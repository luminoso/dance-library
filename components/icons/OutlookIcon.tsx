import React from 'react';

const OutlookIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24">
        <defs>
            <linearGradient id="outlookGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style={{stopColor: '#0072C6', stopOpacity: 1}} />
            <stop offset="100%" style={{stopColor: '#00A4EF', stopOpacity: 1}} />
            </linearGradient>
        </defs>
        <path fill="url(#outlookGradient)" d="M20 5H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm-2 2l-6 4.5L6 7h12zM4 17V8.4l8 6 8-6V17H4z"></path>
    </svg>
);

export default OutlookIcon;
