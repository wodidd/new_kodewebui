import { useCallback, useMemo, useRef, useState } from 'react'

interface VirtualItem<T> {
  item: T
  index: number
  virtualIndex: number
  offsetTop: number
  height: number
}

interface UseVirtualizedListOptions<T> {
  items: T[]
  itemHeight: number | ((item: T, index: number) => number)
  containerHeight: number
  overscan?: number
}

export const useVirtualizedList = <T>({
  items,
  itemHeight,
  containerHeight,
  overscan = 5,
}: UseVirtualizedListOptions<T>) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const [scrollTop, setScrollTop] = useState(0)

  // 计算item高度
  const getItemHeight = useCallback(
    (item: T, index: number) => {
      return typeof itemHeight === 'function' ? itemHeight(item, index) : itemHeight
    },
    [itemHeight]
  )

  // 计算总高度
  const totalHeight = useMemo(() => {
    return items.reduce((total, item, index) => total + getItemHeight(item, index), 0)
  }, [items, getItemHeight])

  // 计算可见范围
  const { startIndex, endIndex, virtualItems } = useMemo(() => {
    const start = Math.max(0, Math.floor(scrollTop / (containerHeight / items.length)) - overscan)
    const end = Math.min(
      items.length - 1,
      Math.ceil((scrollTop + containerHeight) / (containerHeight / items.length)) + overscan
    )

    let offsetTop = 0
    const virtualItems: VirtualItem<T>[] = []

    for (let i = start; i <= end; i++) {
      const item = items[i]
      const height = getItemHeight(item, i)

      virtualItems.push({
        item,
        index: i,
        virtualIndex: i - start,
        offsetTop,
        height,
      })

      offsetTop += height
    }

    return { startIndex: start, endIndex: end, virtualItems }
  }, [items, scrollTop, containerHeight, overscan, getItemHeight])

  // 处理滚动
  const handleScroll = useCallback((event: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(event.currentTarget.scrollTop)
  }, [])

  // 自动滚动到index
  const scrollToIndex = useCallback(
    (index: number, align: 'start' | 'center' | 'end' = 'start') => {
      if (!containerRef.current) return

      let offsetTop = 0
      for (let i = 0; i < index; i++) {
        offsetTop += getItemHeight(items[i], i)
      }

      let scrollTop = offsetTop

      if (align === 'center') {
        scrollTop = offsetTop - containerHeight / 2
      } else if (align === 'end') {
        scrollTop = offsetTop - containerHeight + getItemHeight(items[index], index)
      }

      containerRef.current.scrollTo({
        top: Math.max(0, scrollTop),
        behavior: 'smooth',
      })
    },
    [items, getItemHeight, containerHeight]
  )

  return {
    containerRef,
    totalHeight,
    startIndex,
    endIndex,
    virtualItems,
    handleScroll,
    scrollToIndex,
  }
}