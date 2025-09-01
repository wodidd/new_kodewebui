import React from 'react'

interface AlertProps {
  variant?: 'default' | 'destructive'
  className?: string
  children: React.ReactNode
}

const Alert: React.FC<AlertProps> = ({
  variant = 'default',
  className = '',
  children
}) => {
  const variantClasses = {
    default: 'bg-blue-50 text-blue-800 border-blue-200',
    destructive: 'bg-red-50 text-red-800 border-red-200'
  }

  return (
    <div
      className={`p-4 rounded-md border ${variantClasses[variant]} ${className}`}
      role="alert"
    >
      {children}
    </div>
  )
}

export { Alert }