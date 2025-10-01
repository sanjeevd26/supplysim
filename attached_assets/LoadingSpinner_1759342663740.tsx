
import React from 'react';

const loadingMessages = [
  "Analyzing market trends...",
  "Simulating competitor moves...",
  "Running supply chain logistics...",
  "Calculating financial outcomes...",
  "Aggregating KPI results...",
  "Generating market news...",
  "Finalizing round report...",
];

export const LoadingSpinner: React.FC<{ message?: string }> = ({ message }) => {
    const [currentMessage, setCurrentMessage] = React.useState(message || loadingMessages[0]);

    React.useEffect(() => {
        if (!message) {
            const interval = setInterval(() => {
                setCurrentMessage(prev => {
                    const currentIndex = loadingMessages.indexOf(prev);
                    const nextIndex = (currentIndex + 1) % loadingMessages.length;
                    return loadingMessages[nextIndex];
                });
            }, 2500);
            return () => clearInterval(interval);
        } else {
            setCurrentMessage(message);
        }
    }, [message]);


  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex flex-col justify-center items-center z-50 text-white">
      <div className="w-16 h-16 border-4 border-t-brand-secondary border-r-brand-secondary border-b-brand-secondary border-l-white rounded-full animate-spin"></div>
      <p className="mt-4 text-lg font-semibold tracking-wider">{currentMessage}</p>
    </div>
  );
};
