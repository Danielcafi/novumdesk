module.exports = {
  apps: [{
    name: 'novumdesk',
    script: 'server/index.ts',
    interpreter: 'node',
    interpreter_args: '--loader ts-node/esm',
    cwd: '/var/www/novumdesk',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    env: {
      NODE_ENV: 'production',
      PORT: 5000
    },
    error_file: '/var/log/pm2/novumdesk-error.log',
    out_file: '/var/log/pm2/novumdesk-out.log',
    log_file: '/var/log/pm2/novumdesk.log'
  }]
};