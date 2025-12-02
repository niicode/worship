import React, { useEffect, useState } from 'react';

const baseState = {
  mode: 'black',
  title: '',
  body: '',
  background:
    'radial-gradient(circle at 25% 20%, rgba(124, 93, 255, 0.18), transparent 35%), radial-gradient(circle at 80% 0%, rgba(76, 194, 255, 0.22), transparent 30%), radial-gradient(circle at 50% 80%, rgba(102, 126, 234, 0.12), transparent 40%), #05080e',
  alert: null,
  media: null,
};

export default function Output() {
  const [state, setState] = useState(baseState);
  const [transition, setTransition] = useState('fade');

  useEffect(() => {
    const load = async () => {
      const current = await window.electronAPI?.getOutputState?.();
      if (current) setState(current);
    };
    load();
    const off = window.electronAPI?.onOutputState?.((payload) => {
      setTransition('fade');
      setTimeout(() => {
        setState(payload);
        setTimeout(() => setTransition('none'), 300);
      }, 10);
    });
    return () => off?.();
  }, []);

  const { mode, title, body, alert, background, media } = state;

  const renderContent = () => {
    if (mode === 'black') {
      return <div style={{ height: '100%', background: '#000' }} />;
    }
    if (mode === 'logo') {
      return (
        <div
          style={{
            height: '100%',
            display: 'grid',
            placeItems: 'center',
            background: 'radial-gradient(circle at 50% 50%, rgba(102, 126, 234, 0.15), transparent 70%), linear-gradient(145deg, #0a1018, #0f1e2f)',
            color: '#dfe8ff',
            letterSpacing: 2,
            fontWeight: 700,
            fontSize: '3.5vw',
            textShadow: '0 0 40px rgba(102, 126, 234, 0.3)',
            animation: 'fadeIn 500ms ease-in',
          }}
        >
          Church Logo
        </div>
      );
    }
    if (mode === 'media' && media?.path) {
      const isVideo = media.type === 'Video' || media.path.match(/\.(mp4|webm|mov|avi)$/i);
      return (
        <div
          style={{
            height: '100%',
            width: '100%',
            background: '#000',
            display: 'grid',
            placeItems: 'center',
            opacity: transition === 'fade' ? 0 : 1,
            transition: 'opacity 300ms ease-in-out',
          }}
        >
          {isVideo ? (
            <video
              src={media.path}
              autoPlay
              loop
              muted
              style={{
                maxWidth: '100%',
                maxHeight: '100%',
                objectFit: 'contain',
              }}
            />
          ) : (
            <img
              src={media.path}
              alt={media.title || 'Media'}
              style={{
                maxWidth: '100%',
                maxHeight: '100%',
                objectFit: 'contain',
              }}
            />
          )}
        </div>
      );
    }

    // Check if this is a countdown and if it's in the final seconds
    const isCountdown = title === 'Countdown';
    const countdownValue = isCountdown ? parseInt(body.split(':')[0]) * 60 + parseInt(body.split(':')[1]) : null;
    const isFinalSeconds = isCountdown && countdownValue !== null && countdownValue <= 5;
    
    return (
      <div
        style={{
          height: '100%',
          padding: '6vh 8vw',
          background: background || baseState.background,
          color: '#eaf2ff',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          gap: '3vh',
          opacity: transition === 'fade' ? 0 : 1,
          transition: 'opacity 300ms ease-in-out',
        }}
      >
        {title ? (
          <div 
            style={{ 
              fontSize: '2.2vw', 
              opacity: 0.85, 
              letterSpacing: 0.5,
              fontWeight: 600,
              textShadow: '0 2px 20px rgba(0,0,0,0.3)',
            }}
          >
            {title}
          </div>
        ) : null}
        <div 
          style={{ 
            fontSize: '3.5vw', 
            lineHeight: 1.4, 
            whiteSpace: 'pre-wrap',
            fontWeight: 400,
            textShadow: '0 2px 30px rgba(0,0,0,0.4)',
            maxWidth: '90%',
            color: isFinalSeconds ? '#ff6b6b' : '#eaf2ff',
            animation: isFinalSeconds ? 'countdownPulse 0.5s ease-in-out infinite' : 'none',
            transform: isFinalSeconds ? 'scale(1.1)' : 'scale(1)',
            transition: 'all 0.3s ease',
          }}
        >
          {body}
        </div>
      </div>
    );
  };

  return (
    <div 
      style={{ 
        width: '100vw', 
        height: '100vh', 
        position: 'relative', 
        overflow: 'hidden',
      }}
    >
      <style>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }
        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateX(-50%) translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateX(-50%) translateY(0);
          }
        }
        @keyframes countdownPulse {
          0%, 100% {
            transform: scale(1.1);
            opacity: 1;
          }
          50% {
            transform: scale(1.2);
            opacity: 0.9;
          }
        }
      `}</style>
      {renderContent()}
      {alert ? (
        <div
          style={{
            position: 'absolute',
            bottom: 40,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '16px 24px',
            borderRadius: 16,
            background: alert.color ?? 'rgba(245, 196, 0, 0.95)',
            backdropFilter: 'blur(10px)',
            color: '#0b0f16',
            fontWeight: 700,
            fontSize: '1.2vw',
            boxShadow: '0 10px 40px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.1) inset',
            minWidth: '35vw',
            textAlign: 'center',
            animation: 'slideUp 400ms cubic-bezier(0.4, 0, 0.2, 1)',
          }}
        >
          {alert.message}
        </div>
      ) : null}
    </div>
  );
}
