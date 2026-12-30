# Deployment script for LRICBC Web to Google Cloud Run

$PROJECT_ID = "lricbc-web"
$REGION = "us-central1"
$SERVICE_NAME = "lricbc-web"
$ENV_FILE = ".env"

Write-Host "Starting deployment for project: $PROJECT_ID" -ForegroundColor Cyan

# Check if gcloud is accessible in PATH or common install location
$GCLOUD = "gcloud"
if (!(Get-Command $GCLOUD -ErrorAction SilentlyContinue)) {
    $GCLOUD = "$env:USERPROFILE\AppData\Local\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd"
    if (!(Test-Path $GCLOUD)) {
        Write-Host "error: gcloud command not found. Please install Google Cloud SDK." -ForegroundColor Red
        exit 1
    }
}

# Load environment variables from .env
if (Test-Path $ENV_FILE) {
    Write-Host "Loading environment variables from $ENV_FILE..." -ForegroundColor Gray
    Get-Content $ENV_FILE | ForEach-Object {
        # Match lines like KEY=VALUE, ignoring comments
        if ($_ -match '^\s*(?!#)(?<key>[^=]+)=(?<value>.*)$') {
            $key = $Matches.key.Trim()
            $value = $Matches.value.Trim()
            # Remove quotes if present
            $value = $value -replace '^["'']|["'']$', ''
            Set-Item -Path "Env:$key" -Value $value
        }
    }
} else {
    Write-Host "error: $ENV_FILE file not found. Please create one with ADMIN_POST_KEY." -ForegroundColor Red
    exit 1
}

$ADMIN_POST_KEY = $env:ADMIN_POST_KEY
if (-not $ADMIN_POST_KEY) {
    Write-Host "error: ADMIN_POST_KEY not found in $ENV_FILE." -ForegroundColor Red
    exit 1
}

$GALLERY_ACCESS_PASSWORD = $env:GALLERY_ACCESS_PASSWORD
if (-not $GALLERY_ACCESS_PASSWORD) {
    Write-Host "error: GALLERY_ACCESS_PASSWORD not found in $ENV_FILE." -ForegroundColor Red
    exit 1
}

# Left out when empty, so the value already in production is kept.
$WORSHIP_TEAM_KEY_VAR = ""
if ($env:WORSHIP_TEAM_KEY) {
    $WORSHIP_TEAM_KEY_VAR = ",WORSHIP_TEAM_KEY=$env:WORSHIP_TEAM_KEY"
}

# Build and deploy using Cloud Build
Write-Host "Building and deploying to Cloud Run..." -ForegroundColor Yellow
# NOTE: Ensure the Google Cloud Storage bucket 'lricbc-web-storage' exists.
# You can create it with: gcloud storage buckets create gs://lricbc-web-storage --project $PROJECT_ID
& $GCLOUD run deploy $SERVICE_NAME `
    --source . `
    --project $PROJECT_ID `
    --region $REGION `
    --port 3000 `
    --allow-unauthenticated `
    --platform managed `
    --update-env-vars "ADMIN_POST_KEY=$ADMIN_POST_KEY,GALLERY_ACCESS_PASSWORD=$GALLERY_ACCESS_PASSWORD,DATA_STORAGE_PATH=/app/storage,CHECKIN_SHEET_ID=$env:CHECKIN_SHEET_ID$WORSHIP_TEAM_KEY_VAR" `
    --add-volume "name=storage,type=cloud-storage,bucket=lricbc-web-storage" `
    --add-volume-mount "volume=storage,mount-path=/app/storage" `
    --min-instances 1

if ($LASTEXITCODE -eq 0) {
    Write-Host "Deployment successful! Running content sync..." -ForegroundColor Green
    & ./sync-content.ps1
} else {
    Write-Host "Deployment failed." -ForegroundColor Red
    exit 1
}
