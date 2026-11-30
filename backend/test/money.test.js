import test from 'node:test';
import assert from 'node:assert/strict';
import { toMinorUnits } from '../src/money.js';
test('converts decimal strings without floating point',()=>{assert.equal(toMinorUnits('12.34'),'1234');assert.equal(toMinorUnits('5'),'500');});
test('rejects zero, negative, malformed and excess precision',()=>{for(const v of ['0','-1','1.234','1e3','NaN']) assert.throws(()=>toMinorUnits(v));});
