
import React, { useEffect } from 'react';
import { AlertCircle, X, CheckCircle } from 'lucide-react';

interface ToastProps {
  message: string;
  type: 'error' | 'success' | 'warning';
  onClose: () => void;
}

export const Toast: React.FC<ToastProps> = ({ message, type, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 8000); // Increased duration for readability
    return () => clearTimeout(timer);
  }, [onClose]);

  const bgColor = type === 'error' ? 'bg-red-500' : type === 'warning' ? 'bg-amber-500' : 'bg-green-500';

  const Icon = () => {
    switch (type) {
      case 'success':
        return <CheckCircle className="mr-3 flex-shrink-0" />;
      case 'error':
      case 'warning':
      default:
        return <AlertCircle className="mr-3 flex-shrink-0" />;
    }
  };

  return (
    <div className={`fixed top-5 right-5 ${bgColor} text-white p-4 rounded-lg shadow-lg flex items-center z-50 max-w-md`}>
      <Icon />
      <span className="flex-grow">{message}</span>
      <button onClick={onClose} className="ml-4 p-1 rounded-full hover:bg-white/20 flex-shrink-0">
        <X size={18} />
      </button>
    </div>
  );
};