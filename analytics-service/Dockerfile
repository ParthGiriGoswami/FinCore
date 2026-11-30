FROM python:3.12-slim
WORKDIR /app
COPY analytics-service/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY analytics-service/app ./app
RUN useradd --create-home --uid 10001 appuser
USER appuser
EXPOSE 8000
CMD ["uvicorn","app.main:app","--host","0.0.0.0","--port","8000"]
