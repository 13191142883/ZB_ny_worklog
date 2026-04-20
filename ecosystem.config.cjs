module.exports = {
  apps: [
    {
      name: 'team-worklog',
      script: 'server/dist/index.js',
      cwd: __dirname,
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        DB_PATH: './server/data/worklog.db',
        JWT_SECRET: 'change-me-in-production',
      },
      instances: 1,
      autorestart: true,
      max_memory_restart: '256M',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      error_file: './logs/error.log',
      out_file: './logs/out.log',
      merge_logs: true,
    },
  ],
}
