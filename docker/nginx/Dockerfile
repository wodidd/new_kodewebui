# Reverse Proxy Nginx Dockerfile for KodeWebUI
FROM nginx:alpine

# Install curl for health checks
RUN apk add --no-cache curl

# Copy nginx configuration
COPY default.conf /etc/nginx/conf.d/default.conf

# Create logs directory
RUN mkdir -p /var/log/nginx && \
    chown -R nginx:nginx /var/cache/nginx /var/log/nginx

# Create health check file
RUN echo "Reverse proxy is running" > /usr/share/nginx/html/health.html

# Expose port 80
EXPOSE 80

# Switch to nginx user
USER nginx

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost/health.html || exit 1

# Start nginx
CMD ["nginx", "-g", "daemon off;"]