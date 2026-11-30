import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import pinoHttp from 'pino-http';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { z } from 'zod';
import { pool } from './db.js';
import { authenticate, allowRoles } from './auth.js';
import { toMinorUnits } from './money.js';

const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN?.split(',') ?? false }));
app.use(express.json({ limit: '100kb', verify: (req, res, buf) => { req.rawBody = Buffer.from(buf); } }));
app.use((req,res,next) => { req.id = req.headers['x-request-id']?.toString().slice(0,100) || crypto.randomUUID(); res.setHeader('x-request-id',req.id); next(); });
app.use(pinoHttp({ redact: ['req.headers.authorization','req.body.password'] }));
app.use('/api/v1/auth', rateLimit({ windowMs: 15*60*1000, limit: 30 }));
app.get('/api/v1/health', async (req,res) => {
  try { await pool.query('SELECT 1'); res.json({status:'ok',database:'ok',simulated:true}); }
  catch { res.status(503).json({status:'degraded',database:'unavailable'}); }
});

const registerSchema = z.object({ email:z.string().email().max(254), fullName:z.string().trim().min(2).max(100), password:z.string().min(12).max(128) });
app.post('/api/v1/auth/register', async (req,res,next) => {
  try {
    const input = registerSchema.parse(req.body);
    const hash = await bcrypt.hash(input.password, 12);
    const result = await pool.query('INSERT INTO customers(email,full_name,password_hash) VALUES($1,$2,$3) RETURNING id,email,full_name', [input.email.toLowerCase(),input.fullName,hash]);
    await pool.query('INSERT INTO wallets(customer_id,currency) VALUES($1,$2)',[result.rows[0].id,'INR']);
    const token = jwt.sign({sub:result.rows[0].id,role:'customer'},process.env.JWT_SECRET,{expiresIn:process.env.JWT_EXPIRES_IN || '15m'});
    res.status(201).json({data:{customer:result.rows[0],token},simulated:true});
  } catch(e) { next(e); }
});
app.post('/api/v1/auth/login', async (req,res,next) => {
  try {
    const input = z.object({email:z.string().email(),password:z.string().min(1)}).parse(req.body);
    const r = await pool.query('SELECT id,email,full_name,password_hash,status FROM customers WHERE email=$1',[input.email.toLowerCase()]);
    if (!r.rowCount || r.rows[0].status !== 'active' || !(await bcrypt.compare(input.password,r.rows[0].password_hash))) return res.status(401).json({error:{code:'INVALID_CREDENTIALS',message:'Email or password is incorrect'}});
    const c=r.rows[0]; const token=jwt.sign({sub:c.id,role:'customer'},process.env.JWT_SECRET,{expiresIn:process.env.JWT_EXPIRES_IN || '15m'});
    res.json({data:{customer:{id:c.id,email:c.email,full_name:c.full_name},token}});
  } catch(e){next(e);}
});

app.get('/api/v1/wallets',authenticate,async(req,res,next)=>{
  try {
    const r=await pool.query(`SELECT w.id,w.currency,w.status,COALESCE(SUM(CASE WHEN le.direction='credit' THEN le.amount_minor ELSE -le.amount_minor END),0)::text AS balance_minor
      FROM wallets w LEFT JOIN ledger_entries le ON le.wallet_id=w.id WHERE w.customer_id=$1 GROUP BY w.id ORDER BY w.created_at`,[req.user.sub]);
    res.json({data:r.rows.map(x=>({...x,simulated_balance:true}))});
  }catch(e){next(e);}
});
app.get('/api/v1/beneficiaries',authenticate,async(req,res,next)=>{
  try{const r=await pool.query('SELECT id,display_name,account_reference,created_at FROM beneficiaries WHERE customer_id=$1 ORDER BY created_at DESC',[req.user.sub]);res.json({data:r.rows});}catch(e){next(e);}
});
app.post('/api/v1/beneficiaries',authenticate,async(req,res,next)=>{
  try{const v=z.object({displayName:z.string().trim().min(2).max(80),accountReference:z.string().trim().min(4).max(64)}).parse(req.body);
  const r=await pool.query('INSERT INTO beneficiaries(customer_id,display_name,account_reference) VALUES($1,$2,$3) RETURNING id,display_name,account_reference',[req.user.sub,v.displayName,v.accountReference]);res.status(201).json({data:r.rows[0]});}catch(e){next(e);}
});
app.post('/api/v1/transfers',authenticate,async(req,res,next)=>{
  const schema=z.object({fromWalletId:z.string().uuid(),toWalletId:z.string().uuid(),amount:z.string(),currency:z.string().length(3).default('INR')});
  const key=req.headers['idempotency-key'];
  if(typeof key!=='string'||key.length<8||key.length>128) return res.status(400).json({error:{code:'IDEMPOTENCY_KEY_REQUIRED',message:'Provide an Idempotency-Key header (8–128 characters)'}});
  let client;
  try{
    const v=schema.parse(req.body); const amount=toMinorUnits(v.amount);
    client=await pool.connect(); await client.query('BEGIN');
    const existing=await client.query('SELECT t.* FROM transfers t JOIN wallets w ON w.id=t.from_wallet_id WHERE w.customer_id=$1 AND t.idempotency_key=$2',[req.user.sub,key]);
    if(existing.rowCount){await client.query('COMMIT');return res.json({data:existing.rows[0],idempotentReplay:true});}
    const wallets=await client.query('SELECT id,customer_id,currency,status FROM wallets WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[[v.fromWalletId,v.toWalletId]]);
    if(wallets.rowCount!==2) throw Object.assign(new Error('Wallet not found'),{status:404,code:'WALLET_NOT_FOUND'});
    const from=wallets.rows.find(w=>w.id===v.fromWalletId),to=wallets.rows.find(w=>w.id===v.toWalletId);
    if(from.customer_id!==req.user.sub) throw Object.assign(new Error('Source wallet not owned by customer'),{status:403,code:'WALLET_FORBIDDEN'});
    if(from.status!=='active'||to.status!=='active'||from.currency!==v.currency||to.currency!==v.currency) throw Object.assign(new Error('Wallet state or currency is incompatible'),{status:409,code:'WALLET_NOT_TRANSFERABLE'});
    const bal=await client.query("SELECT COALESCE(SUM(CASE WHEN direction='credit' THEN amount_minor ELSE -amount_minor END),0)::numeric AS balance FROM ledger_entries WHERE wallet_id=$1",[from.id]);
    if(BigInt(bal.rows[0].balance)<BigInt(amount)) throw Object.assign(new Error('Insufficient funds'),{status:409,code:'INSUFFICIENT_FUNDS'});
    const tr=await client.query("INSERT INTO transfers(from_wallet_id,to_wallet_id,amount_minor,currency,status,idempotency_key) VALUES($1,$2,$3,$4,'posted',$5) RETURNING *",[from.id,to.id,amount,v.currency,key]);
    const lt=await client.query("INSERT INTO ledger_transactions(transfer_id,description) VALUES($1,'Wallet transfer') RETURNING id",[tr.rows[0].id]);
    await client.query("INSERT INTO ledger_entries(ledger_transaction_id,wallet_id,direction,amount_minor,currency) VALUES($1,$2,'debit',$3,$4),($1,$5,'credit',$3,$4)",[lt.rows[0].id,from.id,amount,v.currency,to.id]);
    await client.query("INSERT INTO audit_events(actor_customer_id,action,resource_type,resource_id,request_id) VALUES($1,'transfer.posted','transfer',$2,$3)",[req.user.sub,tr.rows[0].id,req.id]);
    await client.query('COMMIT');res.status(201).json({data:tr.rows[0],simulated:true});
  }catch(e){if(client) await client.query('ROLLBACK').catch(()=>{});next(e);}finally{client?.release();}
});
app.get('/api/v1/transfers',authenticate,async(req,res,next)=>{
  try{const r=await pool.query(`SELECT t.* FROM transfers t JOIN wallets w ON w.id=t.from_wallet_id OR w.id=t.to_wallet_id WHERE w.customer_id=$1 ORDER BY t.created_at DESC LIMIT 100`,[req.user.sub]);res.json({data:r.rows});}catch(e){next(e);}
});
app.post('/api/v1/disputes',authenticate,async(req,res,next)=>{
  try{const v=z.object({transferId:z.string().uuid().optional(),reason:z.string().trim().min(10).max(1000)}).parse(req.body);
  const r=await pool.query('INSERT INTO disputes(customer_id,transfer_id,reason) VALUES($1,$2,$3) RETURNING *',[req.user.sub,v.transferId||null,v.reason]);res.status(201).json({data:r.rows[0]});}catch(e){next(e);}
});
app.get('/api/v1/statements',authenticate,async(req,res,next)=>{
  try{const r=await pool.query(`SELECT le.id,le.direction,le.amount_minor::text,le.currency,le.created_at,lt.description FROM ledger_entries le JOIN wallets w ON w.id=le.wallet_id JOIN ledger_transactions lt ON lt.id=le.ledger_transaction_id WHERE w.customer_id=$1 ORDER BY le.created_at DESC LIMIT 200`,[req.user.sub]);res.json({data:r.rows,simulated:true});}catch(e){next(e);}
});
app.post('/api/v1/webhooks/sandbox',express.raw({type:'application/json'}),async(req,res,next)=>{
  try{
    const signature=req.headers['x-fincore-signature']; const raw=req.rawBody;
    const expected=crypto.createHmac('sha256',process.env.WEBHOOK_SECRET).update(raw).digest('hex');
    if(typeof signature!=='string'||!crypto.timingSafeEqual(Buffer.from(signature),Buffer.from(expected))) return res.status(401).json({error:{code:'INVALID_SIGNATURE',message:'Webhook signature invalid'}});
    const event=JSON.parse(raw.toString()); if(!event.id||!event.type) return res.status(400).json({error:{code:'INVALID_EVENT',message:'Event id and type are required'}});
    const r=await pool.query('INSERT INTO provider_events(provider_event_id,event_type,payload,processed_at) VALUES($1,$2,$3,now()) ON CONFLICT(provider_event_id) DO NOTHING RETURNING id',[event.id,event.type,event]);
    res.json({accepted:true,duplicate:r.rowCount===0});
  }catch(e){next(e);}
});
app.use((err,req,res,next)=>{
  if(err instanceof z.ZodError) return res.status(400).json({error:{code:'VALIDATION_ERROR',message:'Request validation failed',details:err.issues.map(i=>({path:i.path,message:i.message}))},requestId:req.id});
  if(err.code==='23505') return res.status(409).json({error:{code:'CONFLICT',message:'A record with these details already exists'},requestId:req.id});
  const status=err.status||500;
  req.log?.error({err,requestId:req.id},'request failed');
  res.status(status).json({error:{code:err.code||'INTERNAL_ERROR',message:status===500?'An unexpected error occurred':err.message},requestId:req.id});
});
const server=app.listen(Number(process.env.PORT||4000),'0.0.0.0',()=>console.log(`FinCore API listening on ${process.env.PORT||4000}`));
const shutdown=()=>server.close(()=>pool.end().finally(()=>process.exit(0)));
process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);
