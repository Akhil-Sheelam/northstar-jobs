# Withdrawn application retention

Withdrawn applications are retained for 30 days after the withdrawal/status update. The cleanup command deletes expired withdrawn applications; their related `ApplicationStatusHistory` rows are deleted by the existing cascade relationship. Active and recently withdrawn applications are not affected.

The command is safe to run repeatedly and does not run migrations or delete any other records:

```powershell
python manage.py cleanup_withdrawn_applications
```

## Run automatically on Windows

Create a daily task in Windows Task Scheduler:

1. Set the action's **Program/script** to the Python executable for this project's virtual environment.
2. Set **Add arguments** to `manage.py cleanup_withdrawn_applications`.
3. Set **Start in** to the project directory containing `manage.py`.
4. Set the trigger to run daily. Choose an off-peak time.

For a Linux deployment, add a daily cron entry using the deployment's Python executable and absolute project directory, for example:

```cron
15 3 * * * /path/to/venv/bin/python /path/to/job_portal/manage.py cleanup_withdrawn_applications
```

The scheduler is environment-specific; configure it in the host's scheduler/cron service. Running the command once manually only performs one cleanup pass.
