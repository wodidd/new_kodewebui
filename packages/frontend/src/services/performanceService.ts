// Using Performance API directly for Core Web Vitals
// This avoids dependency issues with web-vitals library versions

/**
 * 性能指标接口
 */
export interface PerformanceMetrics {
  // Core Web Vitals
  cls?: number; // Cumulative Layout Shift
  fid?: number; // First Input Delay
  lcp?: number; // Largest Contentful Paint
  ttfb?: number; // Time to First Byte
  fcp?: number;  // First Contentful Paint

  // 其他性能指标
  loadTime?: number;
  domReadyTime?: number;
  firstPaint?: number;

  timestamp: string;
  sessionId: string;
  userAgent: string;
  url: string;
}

/**
 * 前端性能监控服务
 */
export class PerformanceService {
  private static instance: PerformanceService;
  private metricsBuffer: PerformanceMetrics[] = [];
  private isInitialized = false;

  private constructor() {}

  public static getInstance(): PerformanceService {
    if (!PerformanceService.instance) {
      PerformanceService.instance = new PerformanceService();
    }
    return PerformanceService.instance;
  }

  /**
   * 初始化性能监控
   */
  public init(): void {
    if (this.isInitialized) return;

    this.isInitialized = true;

    // 收集Core Web Vitals
    this.collectCoreWebVitals();

    // 收集其他性能指标
    this.collectAdditionalMetrics();

    // 设置定期发送指标
    this.setupPeriodicReporting();

    // 监听页面可见性变化
    this.trackVisibilityChanges();
  }

  /**
   * 收集Core Web Vitals
   */
  private collectCoreWebVitals(): void {
    try {
      // Track Largest Contentful Paint using PerformanceObserver
      if ((window as any).PerformanceObserver) {
        const lcpObserver = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          const lastEntry = entries[entries.length - 1] as any;
          if (lastEntry && lastEntry.size > 0) {
            this.addMetric({ lcp: lastEntry.startTime });
          }
        });
        lcpObserver.observe({ entryTypes: ['largest-contentful-paint'] });
      }

      // Track First Contentful Paint
      if ((window as any).PerformanceObserver) {
        const fcpObserver = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          const lastEntry = entries[entries.length - 1] as any;
          if (lastEntry) {
            this.addMetric({ fcp: lastEntry.startTime });
          }
        });
        fcpObserver.observe({ entryTypes: ['paint'] });
      }

      // Track Cumulative Layout Shift (simplified)
      let clsValue = 0;
      if ((window as any).PerformanceObserver) {
        const clsObserver = new PerformanceObserver((list) => {
          const entries = list.getEntries() as any[];
          for (const entry of entries) {
            if (!entry.hadRecentInput) {
              clsValue += entry.value;
            }
          }
        });
        clsObserver.observe({ entryTypes: ['layout-shift'] });
      }

      // Record CLS every 5 seconds
      setInterval(() => {
        if (clsValue > 0) {
          this.addMetric({ cls: clsValue });
          clsValue = 0;
        }
      }, 5000);
    } catch {
      // Core Web Vitals collection failed (silent in production)
    }
  }

  /**
   * 收集其他性能指标
   */
  private collectAdditionalMetrics(): void {
    // 使用Performance API
    if (window.performance && window.performance.timing) {
      const timing = window.performance.timing;
      const loadTime = timing.loadEventEnd - timing.navigationStart;
      const domReadyTime = timing.domContentLoadedEventEnd - timing.navigationStart;
      const firstPaint = this.getFirstPaintTime();

      this.addMetric({
        loadTime,
        domReadyTime,
        firstPaint
      });
    }

    // 监听资源加载性能
    this.trackResourcePerformance();
  }

  /**
   * 跟踪页面可见性变化
   */
  private trackVisibilityChanges(): void {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        // 页面隐藏时发送当前指标
        this.sendMetrics();
      }
    });

    // 离开页面前发送最后一次指标
    window.addEventListener('beforeunload', () => {
      this.sendSyncMetrics();
    });
  }

  /**
   * 跟踪资源加载性能
   */
  private trackResourcePerformance(): void {
    try {
      const observer = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        entries.forEach((entry) => {
          if (entry.entryType === 'resource') {
            const resourceEntry = entry as PerformanceResourceTiming;
            if (resourceEntry.duration > 1000) { // 超过1秒的资源加载
              this.reportSlowResource(resourceEntry);
            }
          }
        });
      });

      observer.observe({ entryTypes: ['resource'] });
    } catch {
      // Resource performance tracking failed (silent in production)
    }
  }

  /**
   * 获取首次绘制时间
   */
  private getFirstPaintTime(): number {
    if (!window.performance) return 0;

    const entries = window.performance.getEntriesByType('paint');
    const firstPaint = entries.find((entry: PerformanceEntry) => entry.name === 'first-paint');
    const firstContentfulPaint = entries.find((entry: PerformanceEntry) => entry.name === 'first-contentful-paint');

    return firstContentfulPaint ? firstContentfulPaint.startTime :
           firstPaint ? firstPaint.startTime : 0;
  }

  /**
   * 添加性能指标
   */
  private addMetric(metrics: Partial<PerformanceMetrics>): void {
    const baseMetric: PerformanceMetrics = {
      timestamp: new Date().toISOString(),
      sessionId: this.getSessionId(),
      userAgent: navigator.userAgent,
      url: window.location.href,
      ...metrics
    };

    this.metricsBuffer.push(baseMetric);

    // 如果缓冲区太大，立即发送
    if (this.metricsBuffer.length >= 10) {
      this.sendMetrics();
    }
  }

  /**
   * 设置定期上报
   */
  private setupPeriodicReporting(): void {
    setInterval(() => {
      if (this.metricsBuffer.length > 0) {
        this.sendMetrics();
      }
    }, 30000); // 每30秒发送一次
  }

  /**
   * 发送性能指标到后端
   */
  private async sendMetrics(): Promise<void> {
    if (this.metricsBuffer.length === 0) return;

    const metrics = [...this.metricsBuffer];
    this.metricsBuffer = [];

    try {
      const response = await fetch('/api/monitoring/performance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ metrics }),
      });

      if (!response.ok) {
        // Failed to send performance metrics (silent error)
        // 重新添加到缓冲区
        this.metricsBuffer.unshift(...metrics);
      }
    } catch {
      // Performance metrics send error (silent in production)
      // 重新添加到缓冲区
      this.metricsBuffer.unshift(...metrics);
    }
  }

  /**
   * 同步发送指标（用于页面卸载）
   */
  private sendSyncMetrics(): void {
    if (this.metricsBuffer.length === 0) return;

    try {
      const blob = new Blob([JSON.stringify({
        metrics: this.metricsBuffer,
        timestamp: new Date().toISOString()
      })], { type: 'application/json' });

      navigator.sendBeacon('/api/monitoring/performance', blob);
    } catch {
      // Sync performance metrics send failed (silent in production)
    }
  }

  /**
   * 报告慢资源
   */
  private reportSlowResource(entry: PerformanceResourceTiming): void {
    const slowResourceMetric = {
      resourceName: entry.name,
      duration: entry.duration,
      size: entry.transferSize,
      type: entry.initiatorType,
      timestamp: new Date().toISOString(),
      sessionId: this.getSessionId(),
      userAgent: navigator.userAgent,
      url: window.location.href,
    };

    // 发送到专门的慢资源端点
    fetch('/api/monitoring/slow-resources', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(slowResourceMetric),
    }).catch(() => {
      // Slow resource report failed (silent in production)
    });
  }

  /**
   * 获取会话ID
   */
  private getSessionId(): string {
    let sessionId = localStorage.getItem('performance_session_id');
    if (!sessionId) {
      sessionId = `perf_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      localStorage.setItem('performance_session_id', sessionId);
    }
    return sessionId;
  }

  /**
   * 手动触发指标发送
   */
  public flushMetrics(): void {
    this.sendMetrics();
  }

  /**
   * 获取当前缓冲的指标（调试用）
   */
  public getBufferedMetrics(): PerformanceMetrics[] {
    return [...this.metricsBuffer];
  }
}

// 导出单例实例
export const performanceService = PerformanceService.getInstance();