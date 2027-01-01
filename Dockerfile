FROM python:3.12-slim AS dependencies
COPY requirements.txt /tmp/
RUN pip install --no-cache-dir --prefix=/install -r /tmp/requirements.txt

FROM python:3.12-slim AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY --from=dependencies /install/ /usr/local/
RUN useradd --create-home --uid 10001 grove && mkdir media staticfiles && chown grove:grove . media staticfiles
COPY --chown=grove:grove . .
USER grove
ENTRYPOINT ["python","docker/backend/entrypoint.py"]

FROM runtime AS development
CMD ["python","manage.py","runserver","0.0.0.0:8000"]

FROM runtime AS production
CMD ["gunicorn","config.wsgi:application","--bind=0.0.0.0:8000","--workers=2","--timeout=60","--access-logfile=-"]
