import React, { useEffect, useState } from 'react';
import Operator from './Operator';
import Output from './Output';

const resolveView = () =>
  window.location.hash.toLowerCase().includes('output') ? 'output' : 'operator';

export default function App() {
  const [view, setView] = useState(resolveView);

  useEffect(() => {
    const handler = () => setView(resolveView());
    window.addEventListener('hashchange', handler);
    return () => window.removeEventListener('hashchange', handler);
  }, []);

  return view === 'output' ? <Output /> : <Operator />;
}
