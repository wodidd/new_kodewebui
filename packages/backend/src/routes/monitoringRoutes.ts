import express from 'express';
import { monitoringService } from '../services/monitoringService';

const router = express.Router();

/**
 * 基础健康检查端点
 */
router.get('/health', async (req, res) => {
  try {
    const health = await monitoringService.getHealth();

    // 根据健康状态设置HTTP状态码
    const statusCode = health.status === 'healthy' ? 200 :
                      health.status === 'degraded' ? 206 : 503;

    res.status(statusCode).json(health);
  } catch (error) {
    console.error('Health check error:', error);
    res.status(503).json({
      status: 'unhealthy',
      error: 'Health check failed',
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * 详细指标端点
 */
router.get('/metrics', async (req, res) => {
  try {
    const metrics = await monitoringService.getMetrics();
    res.json(metrics);
  } catch (error) {
    console.error('Metrics fetch error:', error);
    res.status(500).json({
      error: 'Failed to fetch metrics',
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * 请求统计端点
 */
router.get('/stats/requests', (req, res) => {
  try {
    const stats = monitoringService.getRequestStats();
    res.json(stats);
  } catch (error) {
    console.error('Request stats error:', error);
    res.status(500).json({
      error: 'Failed to fetch request stats',
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * 重置指标计数器
 */
router.post('/reset', (req, res) => {
  try {
    monitoringService.resetCounters();
    res.json({
      message: 'Counters reset successfully',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Reset counters error:', error);
    res.status(500).json({
      error: 'Failed to reset counters',
      timestamp: new Date().toISOString()
    });
  }
});

//
// 性能指标跟踪
//
router.post('/performance', (req, res) => {
  try {
    const { metrics } = req.body;

    if (!Array.isArray(metrics)) {
      return res.status(400).json({ error: 'Metrics must be an array' });
    }

    // 记录性能指标
    console.log('Received performance metrics:', metrics.length, 'entries');

    // 这里可以保存指标到数据库或发送到外部监控服务
    // 例如: await monitoringService.storePerformanceMetrics(metrics);

    // 简单的日志记录用于调试
    if (process.env.NODE_ENV === 'development') {
      metrics.forEach(metric => {
        console.log('Performance metric:', {
          cls: metric.cls,
          fid: metric.fid,
          lcp: metric.lcp,
          fcp: metric.fcp,
          loadTime: metric.loadTime,
          sessionId: metric.sessionId,
          timestamp: metric.timestamp
        });
      });
    }

    res.json({ status: 'success', received: metrics.length });
  } catch (error) {
    console.error('Performance metrics processing error:', error);
    res.status(500).json({ error: 'Failed to process performance metrics' });
  }
});

// 慢资源报告
router.post('/slow-resources', (req, res) => {
  try {
    const slowResource = req.body;

    // 记录慢资源加载
    console.log('Slow resource detected:', {
      resourceName: slowResource.resourceName,
      duration: slowResource.duration,
      size: slowResource.size,
      type: slowResource.type,
      sessionId: slowResource.sessionId
    });

    // 这里可以保存到数据库或发送告警
    // 例如: await monitoringService.reportSlowResource(slowResource);

    res.json({ status: 'success' });
  } catch (error) {
    console.error('Slow resources processing error:', error);
    res.status(500).json({ error: 'Failed to process slow resource report' });
  }
});

export default router;