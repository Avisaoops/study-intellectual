# Study Grove with Docker on Windows 10

## Lesson 1 — Start a private practice environment

Use Docker Desktop in Linux container mode with WSL 2. Check that your Windows build and Docker Desktop version are supported. Use Compose v2.24.4 or newer for Watch and the production overlay. Keep Windows security updates current. If Docker Desktop cannot run on your Windows build, use a supported Windows version or a Linux VM.

Open PowerShell in the folder containing manage.py. No Python virtual environment or host npm install is needed. Extract the ZIP there first, preserving folders and hidden files.

```powershell
Set-Location D:\study-intellectual
docker version
docker compose version
powershell.exe -NoProfile -File .\docker\setup.ps1
docker compose --env-file .env.docker config --quiet
docker compose --env-file .env.docker up --build --watch
```

- Set-Location selects the project folder. Use the same folder in every terminal.
- The first version check needs both Client and Server. If Server is missing, start Docker Desktop. The second checks the Compose plugin.
- The setup script generates two independent random secrets and a local port in .env.docker. It preserves any existing file. If script execution is blocked, review the script and paste its body into PowerShell with the file line replaced by `$file = Join-Path (Get-Location) '.env.docker'`. Keep the file private and backed up. Changing the password in the file after the first launch won't rotate PostgreSQL's saved password.
- --env-file chooses Docker's credentials independently of your Django .env. config --quiet validates without printing resolved secrets. Stop and fix errors before continuing.
- up creates the private network, storage and containers. --build builds images from your code. --watch synchronizes edits from Windows into Linux. Leave this terminal running. The first run downloads dependencies and compiles Next.js, which can take several minutes.

Open **http://127.0.0.1:8080** when the gateway starts. Use this same address consistently because browser logins belong to an origin. If 8080 is occupied, edit GROVE_PORT in .env.docker and rerun up. Substitute your new port in all URLs.

**This starts a fresh database.** Your original Windows database, .env, virtual environment and media folder stay where they are. An existing account won't appear until you import it. For practice, register a separate test account and create a learning path. To import your existing account, read lesson 5 first.

## Lesson 2 — Follow a request

Browser → Nginx on 127.0.0.1:8080 → Next.js on frontend:3000 or Django on backend:8000 → PostgreSQL on db:5432.

An image is a packaged application. A container runs that image. Compose gives each service a network name. Inside Django, localhost means Django's own container, so its database address is db. Only Nginx publishes a host port. Your browser uses /api on the same origin. Docker builds this relative URL into the frontend. Manual npm development retains the original API default.

In a second PowerShell window at the project root, try these commands one at a time.

```powershell
docker compose --env-file .env.docker ps
Invoke-RestMethod http://127.0.0.1:8080/api/health/
docker compose --env-file .env.docker logs --tail 50 backend
docker compose --env-file .env.docker exec backend python manage.py showmigrations
docker compose --env-file .env.docker exec backend python manage.py test
docker compose --env-file .env.docker exec db psql -U grove -d grove -c "SELECT current_database();"
```

- ps shows status and ports. Expect four healthy services after startup.
- Invoke-RestMethod asks Django through Nginx to run SELECT 1. Expect ready=True. A database outage should return HTTP 503.
- logs prints the last 50 backend lines. Substitute frontend, db or gateway to investigate another service.
- exec starts a command in an already running container. showmigrations lists applied migrations with [X]. test creates a temporary Django test database. The final command runs PostgreSQL's client and should print grove.

Edit a heading in frontend/src and save. Watch sends the change to Next.js, which refreshes the browser. Django reloads Python files in apps and config. Changes flow from the host into containers. Keep source edits and generated migrations on the host. For changes to Dockerfiles, Compose, Nginx or environment variables, stop and rerun up --build --watch.

## Lesson 3 — Understand the files

| File | Job |
|---|---|
| Dockerfile | Installs requirements in a Python builder, copies installed packages to a clean runtime, switches to user grove and offers Django development or two Gunicorn workers. |
| .dockerignore | Limits what the backend builder receives. Excludes local credentials, uploads, the virtual environment and unrelated files. |
| docker/backend/entrypoint.py | Runs migrations and gathers static assets before serving. Stops startup on failure and hands process signals to the server. Python avoids Windows shell line-ending issues. Use one backend during startup. Move migrations to a separate job before scaling. |
| config/settings.py | Defines STATIC_ROOT, the destination for collected CSS and JavaScript. |
| config/health.py and config/urls.py | Implement and register the read-only database readiness check. |
| frontend/Dockerfile | Installs locked dependencies under Node 24, offers a development target and builds a smaller standalone runtime that runs as node. |
| frontend/.dockerignore | Keeps Windows node_modules, .next output and local environment files out of the Linux build. |
| frontend/next.config.ts | Enables standalone output only for the Docker production build. |
| compose.yaml | Describes services, startup order, health checks, volumes, local port and Watch rules. |
| compose.prod.yaml | Overrides development settings with Gunicorn, standalone Next.js, DEBUG off and restart policies. |
| docker/nginx/default.conf | Sends /api and /admin to Django, serves collected /static files, forwards other pages and live reload to Next.js and blocks public /media access. Private downloads use the authenticated API. |
| docker/setup.ps1 and .gitignore | Create private local credentials and keep them and database dumps out of Git. |
| .github/workflows/backend.yml | Retains existing checks and adds image builds, a disposable production rehearsal, HTTP checks and cleanup on GitHub runners. |
| README.md and docker/README.md | Link to and explain the Docker workflow. |

Dockerfile keywords to recognize — FROM starts a stage, WORKDIR selects the folder, COPY brings in files, RUN executes during build, ENV provides settings, USER drops privileges, ENTRYPOINT runs startup logic and CMD supplies its default command. COPY --from moves selected output between stages.

## Lesson 4 — Stop, restart and rehearse production

Press Ctrl+C in the Watch terminal. Then run the following in the project folder.

```powershell
docker compose --env-file .env.docker down
docker compose --env-file .env.docker -f compose.yaml -f compose.prod.yaml up -d --build --wait
docker compose --env-file .env.docker -f compose.yaml -f compose.prod.yaml ps
```

down removes containers and the network. Named volumes keep database rows, uploads and collected assets. **Never add -v or --volumes to down on your own data.** The GitHub workflow uses this option only on its disposable runner.

The two -f options merge files in order. -d runs in the background. --wait waits for healthy services. Sign in again and check your learning path survived. Both modes deliberately share Docker data. Health checks report problems. Restart policies restart exited processes, not every unhealthy process.

To return to development, run these two commands.

```powershell
docker compose --env-file .env.docker -f compose.yaml -f compose.prod.yaml down
docker compose --env-file .env.docker up --build --watch
```

This is a local rehearsal. Before public hosting, add HTTPS, secure cookies, a real domain, appropriate Django host and CSRF settings, restricted database credentials, secret management, tested backups and monitoring. The official PostgreSQL image uses its initialization account here for local migrations and Django test database creation. Keep the port bound to loopback.

## Lesson 5 — Optional private data transfer

Skip this lesson if you're happy with a separate practice account. The following example copies an existing local PostgreSQL database and uploads into a **new, separate Compose project** named groveimport. It keeps both the Windows original and your Docker practice project intact. Do not reuse the import project name if that project already contains data. Stop the practice stack first to free port 8080.

1. Stop the Windows Django server and pause edits. Leave Windows PostgreSQL running. Verify the source database name, host, user and port in your local .env. The sample below uses the repository defaults. Adjust them if needed. Use PostgreSQL 16 client tools with a PostgreSQL 16 or older source. If the source is newer, plan a matching PostgreSQL target before starting and avoid restoring a newer dump into 16. PostgreSQL 18 also changes the volume layout.
2. In PowerShell, create a unique private backup outside the repository. Use the PostgreSQL bin directory for pg_dump and pg_restore if they aren't on PATH. Enter your Windows database password at the prompt.

```powershell
$backup = Join-Path $HOME ("grove-backup-" + (Get-Date -Format yyyyMMdd-HHmmss))
New-Item -ItemType Directory -Path $backup -ErrorAction Stop
pg_dump -h localhost -p 5432 -U postgres -W -Fc -f "$backup\grove.dump" study_intellectual_db
if ($LASTEXITCODE -ne 0) { throw "Backup failed" }
pg_restore --list "$backup\grove.dump" | Select-Object -First 12
if (Test-Path .\media) { Copy-Item .\media "$backup\media" -Recurse -ErrorAction Stop }
```

-Fc creates a custom archive. -f writes directly to disk, avoiding binary corruption from Windows PowerShell redirection. --list inspects the archive. Check the listing and the media copy before continuing. Only restore trusted backups. Keep them private because they contain account data and tokens.

3. Start just an empty database. The -p option on Compose isolates the new project's volumes. Run each line separately and stop on any error.

```powershell
docker compose --env-file .env.docker -p groveimport up -d --wait db
docker compose --env-file .env.docker -p groveimport cp "$backup\grove.dump" db:/tmp/grove.dump
docker compose --env-file .env.docker -p groveimport exec db pg_restore -U grove -d grove --single-transaction --no-owner --no-acl /tmp/grove.dump
```

cp puts the archive in the disposable database container. pg_restore imports it as the Docker user in one transaction. If a table already exists, stop and check the target. Avoid dropping existing tables. Keep your original backup.

4. If you have an uploads backup, run the next command. It mounts the backup read-only and copies the files into the new uploads volume as the Django user. Skip this command if you have no media folder.

```powershell
docker compose --env-file .env.docker -p groveimport run --build --rm --no-deps -v "${backup}\media:/source:ro" backend python -c "import shutil; shutil.copytree('/source','/app/media',dirs_exist_ok=True,copy_function=shutil.copyfile)"
```

5. Launch the imported project. The entrypoint applies outstanding migrations to the restored copy.

```powershell
docker compose --env-file .env.docker -p groveimport up --build --watch
```

Sign in with your original username and password. Check paths, practice history and a private document download. Continue including -p groveimport on commands for this copy. Changes in one database never synchronize to the other. Keep both backups and the original installation until you have verified the move.

## Troubleshooting

- If the web page won't open, check ps and logs first. A failed dependency holds back the gateway. If a startup health check times out during first compilation, inspect frontend logs and rerun up after resolving the error.
- If an image download fails, check Docker Desktop's network settings, disk space and registry access. For certificate errors use your organization's trusted CA instructions. Keep TLS verification enabled.
- ESLint peer dependency warnings may appear with the existing lockfile. Look for actual install errors. Linux dependencies stay inside Docker, separate from Windows node_modules.
- If a Watch update is missed, rerun up --build --watch. Static changes rebuild the backend and rerun collectstatic. A multi-stage build reuses cached dependency layers until their inputs change.
- To go back to your manual workflow, stop Compose, activate your normal virtual environment and use your existing .env, python manage.py runserver and frontend npm run dev in separate terminals.
