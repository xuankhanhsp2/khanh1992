import React from 'react';
import { X } from 'lucide-react';

interface ModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    children: React.ReactNode;
    maxWidth?: string;
    bodyClassName?: string;
    containerClassName?: string;
}

export const Modal: React.FC<ModalProps> = ({ 
    isOpen, 
    onClose, 
    title, 
    children, 
    maxWidth = "max-w-lg", 
    bodyClassName = "p-6 overflow-y-auto",
    containerClassName = "bg-white text-slate-900"
}) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/80 z-[2000] flex justify-center items-center backdrop-blur-sm p-2 sm:p-4 animate-fade-in">
            <div className={`${containerClassName} rounded-2xl w-full ${maxWidth} max-h-[92vh] flex flex-col shadow-2xl animate-slide-up relative overflow-hidden`}>
                <div className="flex justify-between items-center p-3.5 sm:p-4 border-b shrink-0">
                    <h3 className="text-base sm:text-lg font-bold">{title}</h3>
                    <button onClick={onClose} className="p-1 hover:bg-gray-100/20 rounded-full transition-colors cursor-pointer">
                        <X size={22} />
                    </button>
                </div>
                <div className={bodyClassName}>
                    {children}
                </div>
            </div>
        </div>
    );
};