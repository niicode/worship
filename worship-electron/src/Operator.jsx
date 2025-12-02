import React, { useEffect, useMemo, useState } from 'react';

const cardStyle = {
  background: 'linear-gradient(135deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.02) 100%)',
  backdropFilter: 'blur(10px)',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: 16,
  padding: 20,
  boxShadow: '0 8px 32px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.05) inset',
  transition: 'all 250ms cubic-bezier(0.4, 0, 0.2, 1)',
};

const buttonStyle = {
  border: 'none',
  borderRadius: 12,
  padding: '12px 20px',
  fontWeight: 600,
  cursor: 'pointer',
  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  color: '#ffffff',
  transition: 'all 250ms cubic-bezier(0.4, 0, 0.2, 1)',
  boxShadow: '0 4px 15px rgba(102, 126, 234, 0.3)',
  position: 'relative',
  overflow: 'hidden',
};

const ghostButton = {
  ...buttonStyle,
  background: 'rgba(255,255,255,0.08)',
  color: '#e8ecf1',
  boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
  border: '1px solid rgba(255,255,255,0.1)',
};

const sendToOutput = (partial) => {
  if (window.electronAPI?.setOutputState) {
    window.electronAPI.setOutputState(partial);
  }
};

export default function Operator() {
  // Default background
  const defaultBackground = 'radial-gradient(circle at 25% 20%, rgba(124, 93, 255, 0.18), transparent 35%), radial-gradient(circle at 80% 0%, rgba(76, 194, 255, 0.22), transparent 30%), radial-gradient(circle at 50% 80%, rgba(102, 126, 234, 0.12), transparent 40%), #05080e';
  
  // Live output state (what's currently on screen)
  const [liveTitle, setLiveTitle] = useState('Welcome');
  const [liveBody, setLiveBody] = useState('Select an item or type to go live.');
  const [liveMode, setLiveMode] = useState('live');
  const [liveBackground, setLiveBackground] = useState(defaultBackground);
  
  // Preview state (what will be sent to output)
  const [previewTitle, setPreviewTitle] = useState('');
  const [previewBody, setPreviewBody] = useState('');
  const [previewMode, setPreviewMode] = useState('live');
  const [previewBackground, setPreviewBackground] = useState(null);
  const [previewMedia, setPreviewMedia] = useState(null);
  const [previewAlert, setPreviewAlert] = useState(null);
  const [hasPreview, setHasPreview] = useState(false);
  
  // Working state (what user is editing)
  const [title, setTitle] = useState('Welcome');
  const [body, setBody] = useState('Select an item or type to go live.');
  const [alertText, setAlertText] = useState('');
  const [mode, setMode] = useState('live');
  const [background, setBackground] = useState(defaultBackground);
  const [initialLoaded, setInitialLoaded] = useState(false);
  const [songQuery, setSongQuery] = useState('');
  const [songs, setSongs] = useState([]);
  const [selectedSong, setSelectedSong] = useState(null);
  const [sections, setSections] = useState([]);
  const [isSearchingSongs, setIsSearchingSongs] = useState(false);
  const [versions, setVersions] = useState([]);
  const [activeVersion, setActiveVersion] = useState('KJV');
  const [bibleQuery, setBibleQuery] = useState('');
  const [bibleResults, setBibleResults] = useState([]);
  const [isSearchingBible, setIsSearchingBible] = useState(false);
  const [bibleBooks, setBibleBooks] = useState([]);
  const [selectedBook, setSelectedBook] = useState('');
  const [bibleChapters, setBibleChapters] = useState([]);
  const [selectedChapter, setSelectedChapter] = useState('');
  const [chapterVerses, setChapterVerses] = useState([]);
  const [localBibleImportStatus, setLocalBibleImportStatus] = useState('');
  const [isSavingPlan, setIsSavingPlan] = useState(false);
  const [services, setServices] = useState([]);
  const [serviceName, setServiceName] = useState('');
  const [countdownSeconds, setCountdownSeconds] = useState(0);
  const [countdownActive, setCountdownActive] = useState(false);
  const [countdownOnOutput, setCountdownOnOutput] = useState(false);
  const [playlist, setPlaylist] = useState([]);
  const [mediaItems, setMediaItems] = useState([]);
  const [isImportingMedia, setIsImportingMedia] = useState(false);
  const [showSongModal, setShowSongModal] = useState(false);
  const [newSong, setNewSong] = useState({
    title: '',
    author: '',
    ccli: '',
    tags: '',
    sections: [{ type: 'Verse', lyrics: '', section_order: 1 }],
  });
  const [bibleImportStatus, setBibleImportStatus] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const current = await window.electronAPI?.getOutputState?.();
        if (current) {
          setLiveTitle(current.title ?? '');
          setLiveBody(current.body ?? '');
          setLiveMode(current.mode ?? 'live');
          setTitle(current.title ?? '');
          setBody(current.body ?? '');
          setMode(current.mode ?? 'live');
          if (current.background) {
            setLiveBackground(current.background);
            setBackground(current.background);
          }
        }
      } finally {
        setInitialLoaded(true);
      }
    };
    load();
  }, []);

  useEffect(() => {
  const loadServices = async () => {
      const list = await window.electronAPI?.plan?.list?.();
      setServices(list || []);
    };
    loadServices();
  }, []);
  
  const importLocalBiblesNow = async () => {
    setLocalBibleImportStatus('Importing local Bibles...');
    const imported = await window.electronAPI?.bible?.importLocalFolders?.();
    if (imported && imported.length) {
      setLocalBibleImportStatus(`Imported ${imported.length} version(s): ${imported.map((i) => i.abbr).join(', ')}`);
      const v = await window.electronAPI?.db?.listVersions();
      setVersions(v || []);
      setSelectedBook('');
      setBibleChapters([]);
      setSelectedChapter('');
      setChapterVerses([]);
    } else {
      setLocalBibleImportStatus('No local Bible folders found or already loaded.');
    }
  };

  const downloadPresetBible = async (preset) => {
    setBibleImportStatus('Download disabled. Use Import JSON or Load Local Bibles.');
  };
  
  // Auto-update preview when title/body changes (for manual editing)
  // Only update if we're in live mode and not showing media/black/logo
  useEffect(() => {
    if (mode === 'live' && (title || body)) {
      setPreviewTitle(title);
      setPreviewBody(body);
      setPreviewMode('live');
      setPreviewBackground(background);
      setPreviewMedia(null);
      setHasPreview(true);
    }
  }, [title, body, background, mode]);

  useEffect(() => {
    const loadVersions = async () => {
      if (!window.electronAPI?.db?.listVersions) return;
      const v = await window.electronAPI.db.listVersions();
      setVersions(v || []);
      if (v?.length && !v.find((x) => x.abbr === activeVersion)) {
        setActiveVersion(v[0].abbr);
      }
    };
    loadVersions();
  }, []);

  useEffect(() => {
    const loadBooks = async () => {
      const books = await window.electronAPI?.db?.listBooks?.(activeVersion);
      setBibleBooks(books || []);
      setSelectedBook('');
      setBibleChapters([]);
      setSelectedChapter('');
      setChapterVerses([]);
    };
    loadBooks();
  }, [activeVersion]);

  useEffect(() => {
    const loadChapters = async () => {
      if (!selectedBook) {
        setBibleChapters([]);
        setSelectedChapter('');
        setChapterVerses([]);
        return;
      }
      const chaps = await window.electronAPI?.db?.listChapters?.({
        abbr: activeVersion,
        book: selectedBook,
      });
      setBibleChapters(chaps || []);
      setSelectedChapter('');
      setChapterVerses([]);
    };
    loadChapters();
  }, [selectedBook, activeVersion]);

  useEffect(() => {
    const loadVerses = async () => {
      if (!selectedBook || !selectedChapter) {
        setChapterVerses([]);
        return;
      }
      const verses = await window.electronAPI?.db?.getChapterVerses?.({
        abbr: activeVersion,
        book: selectedBook,
        chapter: Number(selectedChapter),
      });
      setChapterVerses(verses || []);
    };
    loadVerses();
  }, [selectedChapter, selectedBook, activeVersion]);

  useEffect(() => {
    const loadMedia = async () => {
      if (!window.electronAPI?.media?.list) return;
      const list = await window.electronAPI.media.list();
      setMediaItems(list || []);
    };
    loadMedia();
  }, []);
  
  // Countdown timer interval
  useEffect(() => {
    let interval = null;
    if (countdownActive && countdownSeconds > 0) {
      interval = setInterval(() => {
        setCountdownSeconds((prev) => {
          if (prev <= 1) {
            // When reaching 1, set to 0 and stop
            setCountdownActive(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [countdownActive, countdownSeconds]);
  
  // Update output screen when countdown is active and on output
  useEffect(() => {
    if (countdownOnOutput && countdownActive && countdownSeconds > 0) {
      // Countdown is running - update every second
      sendToOutput({
        mode: 'live',
        title: 'Countdown',
        body: formatTime(countdownSeconds),
        background: background,
      });
    } else if (countdownOnOutput && !countdownActive && countdownSeconds === 0) {
      // Countdown finished - show 0:00 briefly then go to black
      sendToOutput({
        mode: 'live',
        title: 'Countdown',
        body: formatTime(0),
        background: background,
      });
      const timeout = setTimeout(() => {
        sendToOutput({ mode: 'black' });
        setCountdownOnOutput(false);
      }, 1500);
      return () => clearTimeout(timeout);
    } else if (countdownOnOutput && !countdownActive && countdownSeconds > 0) {
      // Countdown paused, stop updating output
      setCountdownOnOutput(false);
    }
  }, [countdownSeconds, countdownOnOutput, countdownActive, background]);

  useEffect(() => {
    let active = true;
    const search = async () => {
      if (!window.electronAPI?.db?.searchSongs) return;
      setIsSearchingSongs(true);
      const results = await window.electronAPI.db.searchSongs(songQuery);
      if (active) {
        setSongs(results);
        setIsSearchingSongs(false);
      }
    };
    const handle = setTimeout(search, 180);
    return () => {
      active = false;
      clearTimeout(handle);
    };
  }, [songQuery]);

  useEffect(() => {
    let active = true;
    const search = async () => {
      const q = (bibleQuery || '').trim();
      if (!q) {
        setBibleResults([]);
        setIsSearchingBible(false);
        return;
      }
      if (!window.electronAPI?.db?.searchVerses) return;
      setIsSearchingBible(true);
      
      // Check if query is a verse range (e.g., "John 3:16-18")
      const rangeMatch = q.match(/^(\w+)\s+(\d+):(\d+)-(\d+)$/i);
      if (rangeMatch) {
        const [, book, chapter, startVerse, endVerse] = rangeMatch;
        try {
          const results = await window.electronAPI.db.getVerseRange({
            book: book.charAt(0).toUpperCase() + book.slice(1).toLowerCase(),
            chapter: Number(chapter),
            startVerse: Number(startVerse),
            endVerse: Number(endVerse),
            abbr: activeVersion,
          });
          if (active) {
            setBibleResults(results || []);
            setIsSearchingBible(false);
          }
        } catch (err) {
          if (active) {
            setBibleResults([]);
            setIsSearchingBible(false);
          }
        }
        return;
      }
      
      try {
        const results = await window.electronAPI.db.searchVerses({ query: q, abbr: activeVersion });
        if (active) {
          setBibleResults(results || []);
          setIsSearchingBible(false);
        }
      } catch (err) {
        if (active) {
          setBibleResults([]);
          setIsSearchingBible(false);
        }
      }
    };
    const handle = setTimeout(search, 200);
    return () => {
      active = false;
      clearTimeout(handle);
    };
  }, [bibleQuery, activeVersion]);

  const loadSongSections = async (song) => {
    setSelectedSong(song);
    setSections([]);
    const result = await window.electronAPI?.db?.getSongSections(song.id);
    setSections(result || []);
  };
  const refreshSongs = async () => {
    if (!window.electronAPI?.db?.searchSongs) return;
    const results = await window.electronAPI.db.searchSongs(songQuery);
    setSongs(results || []);
  };

  // Update preview with content
  const updatePreview = (previewData) => {
    if (previewData.mode) setPreviewMode(previewData.mode);
    if (previewData.title !== undefined) setPreviewTitle(previewData.title);
    if (previewData.body !== undefined) setPreviewBody(previewData.body);
    if (previewData.background !== undefined) setPreviewBackground(previewData.background);
    if (previewData.media !== undefined) setPreviewMedia(previewData.media);
    if (previewData.alert !== undefined) setPreviewAlert(previewData.alert);
    setHasPreview(true);
  };

  // Clear preview
  const clearPreview = () => {
    setPreviewTitle('');
    setPreviewBody('');
    setPreviewMode('live');
    setPreviewBackground(null);
    setPreviewMedia(null);
    setPreviewAlert(null);
    setHasPreview(false);
  };

  // Send preview to output
  const sendPreviewToOutput = () => {
    const outputData = {
      mode: previewMode,
      title: previewTitle,
      body: previewBody,
      background: previewBackground || background,
    };
    if (previewMedia) outputData.media = previewMedia;
    if (previewAlert) outputData.alert = previewAlert;
    
    sendToOutput(outputData);
    
    // Update live state
    setLiveTitle(previewTitle);
    setLiveBody(previewBody);
    setLiveMode(previewMode);
    if (previewBackground) setLiveBackground(previewBackground);
    
    // If sending countdown, mark it as on output
    if (previewTitle === 'Countdown' && countdownActive) {
      setCountdownOnOutput(true);
    } else {
      setCountdownOnOutput(false);
    }
    
    // Clear preview after sending
    clearPreview();
  };

  const pushLive = () => {
    setMode('live');
    updatePreview({ mode: 'live', title, body, background });
  };

  const pushBlack = () => {
    setMode('black');
    updatePreview({ mode: 'black', title: '', body: '' });
  };

  const pushLogo = () => {
    setMode('logo');
    updatePreview({ mode: 'logo', title: '', body: '' });
  };

  const sendPreset = (preset) => {
    setTitle(preset.title);
    setBody(preset.body);
    setMode('live');
    updatePreview({ mode: 'live', title: preset.title, body: preset.body, background });
  };

  const showAlert = () => {
    if (!alertText.trim()) return;
    updatePreview({ alert: { message: alertText.trim(), color: '#f5c400' } });
    setAlertText('');
  };

  const clearAlert = () => {
    updatePreview({ alert: null });
  };

  const backgrounds = useMemo(
    () => [
      {
        name: 'Midnight Violet',
        style:
          'radial-gradient(circle at 25% 20%, rgba(124, 93, 255, 0.18), transparent 35%), radial-gradient(circle at 80% 0%, rgba(76, 194, 255, 0.22), transparent 30%), radial-gradient(circle at 50% 80%, rgba(102, 126, 234, 0.12), transparent 40%), #05080e',
      },
      {
        name: 'Teal Mist',
        style:
          'radial-gradient(circle at 20% 30%, rgba(80, 230, 217, 0.2), transparent 35%), radial-gradient(circle at 80% 10%, rgba(70, 151, 255, 0.22), transparent 35%), radial-gradient(circle at 60% 70%, rgba(79, 172, 254, 0.15), transparent 40%), #041013',
      },
      {
        name: 'Sunset Amber',
        style:
          'radial-gradient(circle at 30% 20%, rgba(255, 193, 77, 0.2), transparent 35%), radial-gradient(circle at 80% 0%, rgba(255, 99, 146, 0.22), transparent 35%), radial-gradient(circle at 50% 80%, rgba(250, 112, 154, 0.15), transparent 40%), #160a0f',
      },
      {
        name: 'Emerald Dream',
        style:
          'radial-gradient(circle at 25% 25%, rgba(67, 233, 123, 0.18), transparent 35%), radial-gradient(circle at 75% 15%, rgba(56, 249, 215, 0.2), transparent 35%), radial-gradient(circle at 50% 75%, rgba(16, 185, 129, 0.15), transparent 40%), #051310',
      },
      {
        name: 'Purple Haze',
        style:
          'radial-gradient(circle at 20% 30%, rgba(139, 92, 246, 0.2), transparent 35%), radial-gradient(circle at 80% 20%, rgba(168, 85, 247, 0.18), transparent 35%), radial-gradient(circle at 50% 80%, rgba(124, 58, 237, 0.15), transparent 40%), #0f0519',
      },
      {
        name: 'Ocean Deep',
        style:
          'radial-gradient(circle at 30% 25%, rgba(59, 130, 246, 0.2), transparent 35%), radial-gradient(circle at 70% 15%, rgba(14, 165, 233, 0.22), transparent 35%), radial-gradient(circle at 50% 75%, rgba(2, 132, 199, 0.15), transparent 40%), #050a14',
      },
      {
        name: 'Plain Dark',
        style: '#05080e',
      },
    ],
    []
  );

  const refreshMedia = async () => {
    const list = await window.electronAPI?.media?.list?.();
    setMediaItems(list || []);
  };

  const importMedia = async () => {
    if (!window.electronAPI?.media?.pickAndImport) return;
    try {
      setIsImportingMedia(true);
      const list = await window.electronAPI.media.pickAndImport();
      setMediaItems(list || []);
    } catch (err) {
      console.error('Failed to import media:', err);
      alert(`Failed to import media: ${err.message}`);
    } finally {
      setIsImportingMedia(false);
    }
  };

  const addSongSectionRow = () => {
    setNewSong((prev) => ({
      ...prev,
      sections: [
        ...prev.sections,
        { type: 'Verse', lyrics: '', section_order: prev.sections.length + 1 },
      ],
    }));
  };

  const updateSongSection = (idx, field, value) => {
    setNewSong((prev) => {
      const sections = prev.sections.map((s, i) =>
        i === idx ? { ...s, [field]: field === 'section_order' ? Number(value) : value } : s
      );
      return { ...prev, sections };
    });
  };

  const removeSongSection = (idx) => {
    setNewSong((prev) => ({
      ...prev,
      sections: prev.sections.filter((_, i) => i !== idx),
    }));
  };

  const saveSong = async () => {
    if (!newSong.title.trim() || !newSong.sections.some((s) => s.lyrics.trim())) {
      alert('Song needs a title and at least one section with lyrics.');
      return;
    }
    try {
      const payload = {
        ...newSong,
        sections: newSong.sections
          .map((s, i) => ({
            ...s,
            section_order: s.section_order || i + 1,
          }))
          .filter((s) => s.lyrics.trim()),
      };
      await window.electronAPI?.db?.addSong(payload);
      setShowSongModal(false);
      setNewSong({
        title: '',
        author: '',
        ccli: '',
        tags: '',
        sections: [{ type: 'Verse', lyrics: '', section_order: 1 }],
      });
      setSongQuery(payload.title);
      await refreshSongs();
    } catch (err) {
      alert(`Failed to save song: ${err.message}`);
    }
  };

  const downloadBible = async (abbr) => {
    try {
      setBibleImportStatus('Downloading...');
      const result = await window.electronAPI?.bible?.downloadVersion(abbr);
      setBibleImportStatus(`Imported ${result?.count || 0} verses for ${result?.version?.abbr}`);
      const v = await window.electronAPI?.db?.listVersions?.();
      setVersions(v || []);
    } catch (err) {
      setBibleImportStatus(`Failed: ${err.message}`);
    }
  };

  const importBibleLocal = async () => {
    try {
      setBibleImportStatus('Importing local file...');
      const result = await window.electronAPI?.bible?.importLocalJson();
      if (result?.canceled) {
        setBibleImportStatus(null);
        return;
      }
      setBibleImportStatus(`Imported ${result?.count || 0} verses for ${result?.version?.abbr}`);
      const v = await window.electronAPI?.db?.listVersions?.();
      setVersions(v || []);
    } catch (err) {
      setBibleImportStatus(`Failed: ${err.message}`);
    }
  };

  const refreshServices = async () => {
    const list = await window.electronAPI?.plan?.list?.();
    setServices(list || []);
  };

  const saveCurrentPlan = async () => {
    if (!playlist.length) {
      alert('Add items to the playlist before saving.');
      return;
    }
    const name = serviceName.trim() || 'Service Plan';
    setIsSavingPlan(true);
    await window.electronAPI?.plan?.save?.({
      name,
      playlist,
      background,
    });
    await refreshServices();
    setServiceName('');
    setIsSavingPlan(false);
  };

  const loadPlanByName = async (name) => {
    if (!name) return;
    const data = await window.electronAPI?.plan?.load?.(name);
    if (!data) return;
    setPlaylist(data.playlist || []);
    if (data.background) {
      setBackground(data.background);
      sendToOutput({ background: data.background });
    }
  };

  const playlistAdd = (item) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setPlaylist((prev) => [...prev, { id, ...item }]);
  };

  const playlistSend = (item) => {
    updatePreview({
      mode: 'live',
      title: item.title,
      body: item.body,
      background,
    });
  };

  const playlistRemove = (id) => {
    setPlaylist((prev) => prev.filter((p) => p.id !== id));
  };

  const playlistMove = (id, delta) => {
    setPlaylist((prev) => {
      const idx = prev.findIndex((p) => p.id === id);
      if (idx === -1) return prev;
      const swap = idx + delta;
      if (swap < 0 || swap >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[swap]] = [next[swap], next[idx]];
      return next;
    });
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const presets = useMemo(
    () => [
      {
        name: 'Verse (John 3:16)',
        title: 'John 3:16',
        body: 'For God so loved the world that he gave his one and only Son...',
      },
      {
        name: 'Chorus (Example)',
        title: 'Chorus',
        body: 'I surrender all, I surrender all,\nAll to Thee, my blessed Savior, I surrender all.',
      },
      {
        name: 'Welcome',
        title: 'Welcome Home',
        body: 'We are glad you are here today.',
      },
    ],
    []
  );
  
  // Update countdown in preview when it changes
  useEffect(() => {
    if (countdownActive && countdownSeconds >= 0) {
      updatePreview({
        mode: 'live',
        title: 'Countdown',
        body: formatTime(countdownSeconds),
        background,
      });
    }
  }, [countdownSeconds, countdownActive, background]);

  return (
    <>
      <div
        style={{
          display: 'flex',
          height: '100vh',
          width: '100vw',
          overflow: 'hidden',
          padding: 20,
          gap: 16,
          color: '#e8ecf1',
          background: 'transparent',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            flex: 2,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            overflowY: 'auto',
            overflowX: 'hidden',
            paddingRight: 8,
            minHeight: 0,
          }}
        >
        <div style={{ ...cardStyle }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 11, opacity: 0.6, letterSpacing: 1, textTransform: 'uppercase' }}>STATUS</div>
              <div style={{ 
                fontWeight: 700, 
                marginTop: 6, 
                letterSpacing: 1.5,
                fontSize: 16,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}>
                {initialLoaded ? (
                  <>
                    <span style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: mode === 'live' 
                        ? 'linear-gradient(135deg, #43e97b, #38f9d7)' 
                        : mode === 'black'
                        ? '#333'
                        : 'linear-gradient(135deg, #667eea, #764ba2)',
                      boxShadow: mode === 'live' ? '0 0 12px rgba(67, 233, 123, 0.6)' : 'none',
                      animation: mode === 'live' ? 'pulse 2s ease-in-out infinite' : 'none',
                    }} />
                    {mode.toUpperCase()}
                  </>
                ) : (
                  'LOADING...'
                )}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button style={ghostButton} onClick={pushBlack}>
                Preview Black
              </button>
              <button style={ghostButton} onClick={pushLogo}>
                Preview Logo
              </button>
              <button style={ghostButton} onClick={pushLive}>
                Update Preview
              </button>
            </div>
          </div>
          <style>{`
            @keyframes pulse {
              0%, 100% { opacity: 1; }
              50% { opacity: 0.6; }
            }
          `}</style>
        </div>

        <div style={{ ...cardStyle }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 8, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: 12, opacity: 0.7 }}>BIBLE BY BOOK</div>
              <div style={{ fontWeight: 700 }}>Select book → chapter → verse</div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <button style={{ ...ghostButton, padding: '8px 12px', fontSize: 12 }} onClick={importLocalBiblesNow}>
                Load Local Bibles
              </button>
              <div style={{ fontSize: 12, opacity: 0.7, minWidth: 180 }}>
                {localBibleImportStatus || bibleImportStatus || 'Import local bibles (JSON folders) to refresh versions'}
              </div>
            </div>
            <select
              value={activeVersion}
              onChange={(e) => setActiveVersion(e.target.value)}
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                border: '1px solid rgba(255,255,255,0.1)',
                background: 'rgba(255,255,255,0.06)',
                color: '#e8ecf1',
              }}
            >
              {versions.map((v) => (
                <option key={v.id} value={v.abbr}>
                  {v.abbr} — {v.name}
                </option>
              ))}
            </select>
            <select
              value={selectedBook}
              onChange={(e) => setSelectedBook(e.target.value)}
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                border: '1px solid rgba(255,255,255,0.1)',
                background: 'rgba(255,255,255,0.06)',
                color: '#e8ecf1',
                minWidth: 140,
              }}
            >
              <option value="">Select book</option>
              {bibleBooks.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
            <select
              value={selectedChapter}
              onChange={(e) => setSelectedChapter(e.target.value)}
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                border: '1px solid rgba(255,255,255,0.1)',
                background: 'rgba(255,255,255,0.06)',
                color: '#e8ecf1',
                minWidth: 100,
              }}
            >
              <option value="">Chapter</option>
              {bibleChapters.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div
            style={{
              border: '1px solid rgba(255,255,255,0.06)',
              borderRadius: 10,
              padding: 8,
              maxHeight: 240,
              overflowY: 'auto',
              background: 'rgba(255,255,255,0.02)',
            }}
          >
            {chapterVerses.length === 0 ? (
              <div style={{ opacity: 0.6, fontSize: 13, padding: 8 }}>
                {selectedBook && selectedChapter ? 'No verses found' : 'Choose a book and chapter'}
              </div>
            ) : (
              chapterVerses.map((v) => (
                <div
                  key={`${selectedBook}-${selectedChapter}-${v.verse}`}
                  style={{
                    border: '1px solid rgba(255,255,255,0.06)',
                    borderRadius: 8,
                    padding: 8,
                    marginBottom: 8,
                    background: 'rgba(255,255,255,0.03)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>
                      {selectedBook} {selectedChapter}:{v.verse} ({activeVersion})
                    </div>
                  </div>
                  <div
                    style={{
                      marginTop: 6,
                      fontSize: 13,
                      lineHeight: 1.35,
                      opacity: 0.9,
                    }}
                  >
                    {v.text}
                  </div>
                  <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                    <button
                      style={{ ...ghostButton, padding: '6px 10px', fontSize: 12 }}
                      onClick={() =>
                        sendToOutput({
                          mode: 'live',
                          title: `${selectedBook} ${selectedChapter}:${v.verse} (${activeVersion})`,
                          body: v.text,
                          background,
                        })
                      }
                    >
                      Send
                    </button>
                    <button
                      style={{ ...ghostButton, padding: '6px 10px', fontSize: 12 }}
                      onClick={() =>
                        playlistAdd({
                          type: 'bible',
                          title: `${selectedBook} ${selectedChapter}:${v.verse} (${activeVersion})`,
                          body: v.text,
                        })
                      }
                    >
                      Add
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 10 }}>
            <div style={{ flex: 1 }}>
              <label style={{ fontSize: 12, opacity: 0.7 }}>TITLE</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                style={{
                  width: '100%',
                  marginTop: 6,
                  padding: 14,
                  borderRadius: 12,
                  border: '1px solid rgba(255,255,255,0.12)',
                  background: 'rgba(255,255,255,0.05)',
                  color: '#e8ecf1',
                  fontSize: 14,
                  transition: 'all 250ms cubic-bezier(0.4, 0, 0.2, 1)',
                }}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ fontSize: 12, opacity: 0.7 }}>ALERT</label>
              <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                <input
                  value={alertText}
                  onChange={(e) => setAlertText(e.target.value)}
                  placeholder="e.g., Child 021, your parent needs you"
                  style={{
                    flex: 1,
                    padding: 14,
                    borderRadius: 12,
                    border: '1px solid rgba(255,255,255,0.12)',
                    background: 'rgba(255,255,255,0.05)',
                    color: '#e8ecf1',
                    fontSize: 14,
                    transition: 'all 250ms cubic-bezier(0.4, 0, 0.2, 1)',
                  }}
                />
                <button style={ghostButton} onClick={showAlert}>
                  Show
                </button>
                <button style={ghostButton} onClick={clearAlert}>
                  Clear
                </button>
              </div>
            </div>
          </div>

          <label style={{ fontSize: 12, opacity: 0.7 }}>BODY</label>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={8}
            style={{
              width: '100%',
              padding: 14,
              borderRadius: 12,
              border: '1px solid rgba(255,255,255,0.12)',
              background: 'rgba(255,255,255,0.05)',
              color: '#e8ecf1',
              resize: 'vertical',
              lineHeight: 1.5,
              fontSize: 14,
              transition: 'all 250ms cubic-bezier(0.4, 0, 0.2, 1)',
            }}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button style={ghostButton} onClick={pushLive}>
              Update Preview
            </button>
          </div>
        </div>

        <div style={{ ...cardStyle }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {presets.map((preset) => (
              <button
                key={preset.name}
                style={{
                  ...ghostButton,
                  padding: '12px 16px',
                  background: 'rgba(255,255,255,0.06)',
                  minWidth: 160,
                  fontSize: 13,
                }}
                onClick={() => sendPreset(preset)}
              >
                {preset.name}
              </button>
            ))}
          </div>
        </div>
      </div>

        <div
          style={{
            flex: 1,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            overflowY: 'auto',
            overflowX: 'hidden',
            paddingRight: 8,
            minHeight: 0,
          }}
        >
          <div style={{ ...cardStyle, flex: '0 0 auto', position: 'sticky', top: 0, zIndex: 2, minWidth: 0 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <div style={{ fontSize: 12, opacity: 0.7, letterSpacing: 1 }}>PREVIEW</div>
                  <div style={{ fontSize: 10, opacity: 0.5, marginTop: 2 }}>
                    {hasPreview ? 'Ready to send' : 'No preview'}
                  </div>
                </div>
                {hasPreview && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button 
                      style={{ ...ghostButton, padding: '8px 14px', fontSize: 12, whiteSpace: 'nowrap' }} 
                      onClick={clearPreview}
                    >
                      Clear
                    </button>
                    <button 
                      style={{ ...buttonStyle, padding: '10px 20px', fontSize: 13, whiteSpace: 'nowrap' }} 
                      onClick={sendPreviewToOutput}
                    >
                      Send to Output
                    </button>
                  </div>
                )}
              </div>
            </div>
            <div
              style={{
                borderRadius: 16,
                overflow: 'hidden',
                background: (hasPreview && previewBackground) ? previewBackground : background,
                border: hasPreview ? '2px solid rgba(102, 126, 234, 0.5)' : '1px solid rgba(255,255,255,0.1)',
                minHeight: 320,
                padding: 24,
                position: 'relative',
                boxShadow: hasPreview 
                  ? '0 8px 32px rgba(102, 126, 234, 0.3), 0 0 0 1px rgba(255,255,255,0.05) inset' 
                  : '0 8px 32px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.05) inset',
                transition: 'all 300ms ease',
              }}
            >
              {!hasPreview ? (
                <div style={{ 
                  display: 'flex', 
                  flexDirection: 'column', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  height: '100%',
                  opacity: 0.4,
                  textAlign: 'center',
                  gap: 8,
                }}>
                  <div style={{ fontSize: 48 }}>👁️</div>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>Preview will appear here</div>
                  <div style={{ fontSize: 12 }}>Select content or type to preview</div>
                </div>
              ) : previewMode === 'black' ? (
                <div
                  style={{
                    height: '100%',
                    background: '#000',
                    display: 'grid',
                    placeItems: 'center',
                    color: '#666',
                    fontSize: 18,
                    fontWeight: 600,
                  }}
                >
                  Black
                </div>
              ) : previewMode === 'logo' ? (
                <div
                  style={{
                    height: '100%',
                    display: 'grid',
                    placeItems: 'center',
                    color: '#c0d6ff',
                    letterSpacing: 2,
                    fontWeight: 700,
                    fontSize: 24,
                  }}
                >
                  Church Logo
                </div>
              ) : previewMode === 'media' && previewMedia?.path ? (
                <div
                  style={{
                    height: '100%',
                    width: '100%',
                    background: '#000',
                    display: 'grid',
                    placeItems: 'center',
                    borderRadius: 12,
                    overflow: 'hidden',
                  }}
                >
                  <img
                    src={previewMedia.path}
                    alt={previewMedia.title || 'Media'}
                    style={{
                      maxWidth: '100%',
                      maxHeight: '100%',
                      objectFit: 'contain',
                    }}
                  />
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {previewTitle && (
                    <div style={{ fontSize: 16, opacity: 0.85, fontWeight: 600, letterSpacing: 0.3 }}>
                      {previewTitle}
                    </div>
                  )}
                  {previewBody && (
                    <div style={{ fontSize: 22, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                      {previewBody}
                    </div>
                  )}
                  {!previewTitle && !previewBody && (
                    <div style={{ opacity: 0.5, fontSize: 14 }}>Empty preview</div>
                  )}
                </div>
              )}
              {previewAlert && (
                <div
                  style={{
                    position: 'absolute',
                    bottom: 20,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    padding: '12px 20px',
                    borderRadius: 12,
                    background: previewAlert.color ?? 'rgba(245, 196, 0, 0.95)',
                    color: '#0b0f16',
                    fontWeight: 700,
                    fontSize: 13,
                    boxShadow: '0 4px 20px rgba(0,0,0,0.4)',
                  }}
                >
                  {previewAlert.message}
                </div>
              )}
            </div>
          </div>

        <div style={{ ...cardStyle }}>
          <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 8 }}>QUICK TOOLS</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button style={ghostButton} onClick={pushBlack}>
              Preview Black
            </button>
            <button style={ghostButton} onClick={pushLogo}>
              Preview Logo
            </button>
            <button
              style={ghostButton}
              onClick={() => {
                setTitle('');
                setBody('');
                updatePreview({ mode: 'live', title: '', body: '', background });
              }}
            >
              Clear Preview
            </button>
          </div>
        </div>

        <div style={{ ...cardStyle }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 12, opacity: 0.7 }}>MEDIA</div>
              <div style={{ fontWeight: 700 }}>Images Library</div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button style={{ ...ghostButton, padding: '8px 12px', fontSize: 12 }} onClick={refreshMedia}>
                Refresh
              </button>
              <button
                style={{ ...buttonStyle, padding: '8px 12px', fontSize: 12 }}
                onClick={importMedia}
                disabled={isImportingMedia}
              >
                {isImportingMedia ? 'Importing…' : 'Import Images'}
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 10 }}>
            {mediaItems.length === 0 ? (
              <div style={{ opacity: 0.6, fontSize: 13 }}>No media yet. Import some images.</div>
            ) : (
              mediaItems.map((m) => {
                const url = `file://${m.path}`;
                return (
                  <div
                    key={m.id}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = 'scale(1.05)';
                      e.currentTarget.style.boxShadow = '0 8px 24px rgba(0,0,0,0.5)';
                      e.currentTarget.style.borderColor = 'rgba(255,255,255,0.25)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'scale(1)';
                      e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.3)';
                      e.currentTarget.style.borderColor = 'rgba(255,255,255,0.15)';
                    }}
                  style={{
                    width: 190,
                    height: 130,
                    borderRadius: 14,
                    border: '1px solid rgba(255,255,255,0.15)',
                    overflow: 'hidden',
                    position: 'relative',
                    backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.3), rgba(0,0,0,0.75)), url("${url}")`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'flex-end',
                    padding: 12,
                    gap: 8,
                    boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
                    transition: 'all 250ms cubic-bezier(0.4, 0, 0.2, 1)',
                    cursor: 'pointer',
                  }}
                  >
                    <div style={{ fontWeight: 700, fontSize: 13 }}>{m.title}</div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        style={{ ...ghostButton, padding: '8px 12px', fontSize: 12, background: 'rgba(255,255,255,0.18)', backdropFilter: 'blur(10px)' }}
                        onClick={() => {
                          const bgUrl = `url("${url}") center/cover no-repeat`;
                          setBackground(bgUrl);
                          updatePreview({ background: bgUrl });
                        }}
                      >
                        Preview Background
                      </button>
                      <button
                        style={{ ...ghostButton, padding: '8px 12px', fontSize: 12, background: 'rgba(255,255,255,0.18)', backdropFilter: 'blur(10px)' }}
                        onClick={() =>
                          updatePreview({
                            mode: 'media',
                            media: { type: m.type, path: url },
                            title: '',
                            body: '',
                          })
                        }
                      >
                        Preview Fullscreen
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div style={{ ...cardStyle }}>
          <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 8 }}>BACKGROUNDS</div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {backgrounds.map((bg) => (
              <button
                key={bg.name}
                onClick={() => {
                  setBackground(bg.style);
                  updatePreview({ background: bg.style });
                }}
                onMouseEnter={(e) => {
                  if (background !== bg.style) {
                    e.currentTarget.style.transform = 'scale(1.05)';
                    e.currentTarget.style.boxShadow = '0 6px 20px rgba(0,0,0,0.4)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (background !== bg.style) {
                    e.currentTarget.style.transform = 'scale(1)';
                    e.currentTarget.style.boxShadow = background === bg.style 
                      ? '0 8px 24px rgba(102, 126, 234, 0.4), 0 0 0 2px rgba(102, 126, 234, 0.2)' 
                      : '0 4px 12px rgba(0,0,0,0.2)';
                  }
                }}
                style={{
                  width: 150,
                  height: 90,
                  borderRadius: 14,
                  border: background === bg.style ? '2px solid #667eea' : '1px solid rgba(255,255,255,0.12)',
                  background: bg.style,
                  color: '#e8ecf1',
                  fontWeight: 600,
                  fontSize: 13,
                  cursor: 'pointer',
                  boxShadow: background === bg.style 
                    ? '0 8px 24px rgba(102, 126, 234, 0.4), 0 0 0 2px rgba(102, 126, 234, 0.2)' 
                    : '0 4px 12px rgba(0,0,0,0.2)',
                  transition: 'all 250ms cubic-bezier(0.4, 0, 0.2, 1)',
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                {bg.name}
              </button>
            ))}
          </div>
        </div>

        <div style={{ ...cardStyle }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 12, opacity: 0.7 }}>SONGS</div>
              <div style={{ fontWeight: 700 }}>Add a Song</div>
            </div>
            <button style={buttonStyle} onClick={() => setShowSongModal(true)}>
              New Song
            </button>
          </div>
        </div>

        <div style={{ ...cardStyle }}>
          <div
            style={{
              display: 'flex',
              gap: 10,
              alignItems: 'center',
              marginBottom: 8,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ fontSize: 12, opacity: 0.7 }}>BIBLE</div>
              <div style={{ fontWeight: 700 }}>Search & Send</div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <button style={{ ...ghostButton, padding: '8px 12px', fontSize: 12 }} onClick={importBibleLocal}>
                Import JSON
              </button>
              <button style={{ ...ghostButton, padding: '8px 12px', fontSize: 12 }} onClick={importLocalBiblesNow}>
                Load Local Bibles
              </button>
              <div style={{ fontSize: 12, opacity: 0.7 }}>
                {localBibleImportStatus || bibleImportStatus || 'Local Bibles auto-loaded from project folders'}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                value={activeVersion}
                onChange={(e) => setActiveVersion(e.target.value)}
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: '1px solid rgba(255,255,255,0.1)',
                  background: 'rgba(255,255,255,0.06)',
                  color: '#e8ecf1',
                }}
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.abbr}>
                    {v.abbr} — {v.name}
                  </option>
                ))}
              </select>
              <select
                value={selectedBook}
                onChange={(e) => setSelectedBook(e.target.value)}
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: '1px solid rgba(255,255,255,0.1)',
                  background: 'rgba(255,255,255,0.06)',
                  color: '#e8ecf1',
                  minWidth: 140,
                }}
              >
                <option value="">Select book</option>
                {bibleBooks.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              <select
                value={selectedChapter}
                onChange={(e) => setSelectedChapter(e.target.value)}
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: '1px solid rgba(255,255,255,0.1)',
                  background: 'rgba(255,255,255,0.06)',
                  color: '#e8ecf1',
                  minWidth: 100,
                }}
              >
                <option value="">Chapter</option>
                {bibleChapters.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <input
              value={bibleQuery}
              onChange={(e) => setBibleQuery(e.target.value)}
              placeholder="e.g., John 3:16"
              style={{
                flex: 1,
                minWidth: 180,
                padding: 12,
                borderRadius: 12,
                border: '1px solid rgba(255,255,255,0.12)',
                background: 'rgba(255,255,255,0.05)',
                color: '#e8ecf1',
                fontSize: 14,
                transition: 'all 250ms cubic-bezier(0.4, 0, 0.2, 1)',
              }}
            />
            <div style={{ fontSize: 12, opacity: 0.6, minWidth: 80 }}>
              {isSearchingBible ? 'Searching…' : `${bibleResults.length || 0} found`}
            </div>
          </div>

          <div
                style={{
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 12,
                  padding: 10,
                  maxHeight: 240,
                  overflowY: 'auto',
                  background: 'rgba(255,255,255,0.03)',
                  backdropFilter: 'blur(10px)',
                }}
          >
            {bibleResults.length === 0 ? (
              <div style={{ opacity: 0.6, fontSize: 13, padding: 8 }}>
                {bibleQuery ? 'No verses found' : 'Type a reference or keywords'}
              </div>
            ) : (
              bibleResults.map((v) => (
                <div
                      key={v.id}
                      style={{
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: 12,
                        padding: 12,
                    marginBottom: 10,
                    background: 'rgba(255,255,255,0.04)',
                    backdropFilter: 'blur(10px)',
                    transition: 'all 200ms ease',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: 13 }}>
                      {v.book} {v.chapter}:{v.verse} ({v.abbr})
                    </div>
                  </div>
                      <div
                        style={{
                          marginTop: 6,
                          fontSize: 13,
                          lineHeight: 1.35,
                          opacity: 0.9,
                        }}
                      >
                        {v.text}
                      </div>
                      <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                        <button
                          style={{ ...ghostButton, padding: '6px 10px', fontSize: 12 }}
                          onClick={() => {
                            // If multiple verses, combine them
                            const verses = bibleResults.filter(r => 
                              r.book === v.book && r.chapter === v.chapter && r.abbr === v.abbr
                            );
                            const verseNums = verses.map(r => r.verse).sort((a, b) => a - b);
                            const isRange = verseNums.length > 1;
                            const ref = isRange 
                              ? `${v.book} ${v.chapter}:${verseNums[0]}-${verseNums[verseNums.length - 1]}`
                              : `${v.book} ${v.chapter}:${v.verse}`;
                            const text = isRange 
                              ? verses.sort((a, b) => a.verse - b.verse).map(r => `${r.verse} ${r.text}`).join('\n\n')
                              : v.text;
                            updatePreview({
                              mode: 'live',
                              title: `${ref} (${v.abbr})`,
                              body: text,
                              background,
                            });
                          }}
                        >
                          Preview
                        </button>
                        <button
                          style={{ ...ghostButton, padding: '6px 10px', fontSize: 12 }}
                          onClick={() =>
                            playlistAdd({
                              type: 'bible',
                              title: `${v.book} ${v.chapter}:${v.verse} (${v.abbr})`,
                              body: v.text,
                            })
                          }
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  ))
                )}
          </div>
        </div>

        <div style={{ ...cardStyle }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 10,
            }}
          >
            <div>
              <div style={{ fontSize: 12, opacity: 0.7 }}>SONGS (LOCAL DB)</div>
              <div style={{ fontWeight: 700 }}>{selectedSong ? selectedSong.title : 'Library'}</div>
            </div>
            <input
              value={songQuery}
              onChange={(e) => setSongQuery(e.target.value)}
              placeholder="Search songs..."
              style={{
                padding: 10,
                borderRadius: 10,
                border: '1px solid rgba(255,255,255,0.1)',
                background: 'rgba(255,255,255,0.04)',
                color: '#e8ecf1',
                minWidth: 180,
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: 12, minHeight: 180 }}>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 12, opacity: 0.7, display: 'flex', justifyContent: 'space-between' }}>
                <span>Results</span>
                <span>{isSearchingSongs ? 'Searching…' : `${songs.length || 0}`}</span>
              </div>
              <div
                style={{
                  border: '1px solid rgba(255,255,255,0.06)',
                  borderRadius: 10,
                  padding: 6,
                  maxHeight: 220,
                  overflowY: 'auto',
                  background: 'rgba(255,255,255,0.02)',
                }}
              >
                {songs.length === 0 ? (
                  <div style={{ opacity: 0.6, fontSize: 13, padding: 8 }}>
                    {songQuery ? 'No matches yet' : 'Type to search songs'}
                  </div>
                ) : (
                  songs.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => loadSongSections(s)}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        padding: '10px 12px',
                        borderRadius: 8,
                        background:
                          selectedSong?.id === s.id
                            ? 'linear-gradient(135deg, rgba(102,126,234,0.2), rgba(118,75,162,0.25))'
                            : 'transparent',
                        color: '#e8ecf1',
                        cursor: 'pointer',
                        transition: 'all 200ms ease',
                        border: selectedSong?.id === s.id ? '1px solid rgba(102,126,234,0.3)' : '1px solid transparent',
                      }}
                    >
                      <div style={{ fontWeight: 600 }}>{s.title}</div>
                      <div style={{ opacity: 0.7, fontSize: 12 }}>{s.author}</div>
                    </button>
                  ))
                )}
              </div>
            </div>

            <div style={{ flex: 1.2, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 12, opacity: 0.7 }}>Sections</div>
              <div
                style={{
                  border: '1px solid rgba(255,255,255,0.06)',
                  borderRadius: 10,
                  padding: 6,
                  maxHeight: 220,
                  overflowY: 'auto',
                  background: 'rgba(255,255,255,0.02)',
                }}
              >
                {sections.length === 0 ? (
                  <div style={{ opacity: 0.6, fontSize: 13, padding: 8 }}>
                    {selectedSong ? 'No sections found' : 'Select a song'}
                  </div>
                ) : (
                  sections.map((section) => (
                    <div
                      key={section.id}
                      style={{
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: 12,
                        padding: 12,
                        marginBottom: 10,
                        background: 'rgba(255,255,255,0.04)',
                        backdropFilter: 'blur(10px)',
                        transition: 'all 200ms ease',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ fontWeight: 700, fontSize: 13 }}>
                          {section.type} #{section.section_order}
                        </div>
                        <button
                          style={{ ...ghostButton, padding: '6px 10px', fontSize: 12 }}
                          onClick={() =>
                            updatePreview({
                              mode: 'live',
                              title: selectedSong?.title || section.type,
                              body: section.lyrics,
                              background,
                            })
                          }
                        >
                          Preview
                        </button>
                        <button
                          style={{ ...ghostButton, padding: '6px 10px', fontSize: 12 }}
                          onClick={() =>
                            playlistAdd({
                              type: 'song',
                              title: `${selectedSong?.title || section.type} (${section.type})`,
                              body: section.lyrics,
                            })
                          }
                        >
                          Add
                        </button>
                      </div>
                      <div
                        style={{
                          marginTop: 6,
                          fontSize: 13,
                          lineHeight: 1.35,
                          opacity: 0.9,
                          whiteSpace: 'pre-wrap',
                        }}
                      >
                        {section.lyrics}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        <div style={{ ...cardStyle }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div>
                <div style={{ fontSize: 12, opacity: 0.7 }}>SERVICE PLAYLIST</div>
                <div style={{ fontWeight: 700 }}>Flow for today</div>
              </div>
              <button
                style={{ ...ghostButton, padding: '8px 12px', fontSize: 12, whiteSpace: 'nowrap' }}
                onClick={() => setPlaylist([])}
              >
                Clear All
              </button>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                value={serviceName}
                onChange={(e) => setServiceName(e.target.value)}
                placeholder="Service name..."
                style={{
                  padding: '8px 12px',
                  borderRadius: 10,
                  border: '1px solid rgba(255,255,255,0.12)',
                  background: 'rgba(255,255,255,0.05)',
                  color: '#e8ecf1',
                  fontSize: 12,
                  minWidth: 120,
                  flex: '1 1 150px',
                  maxWidth: 200,
                }}
              />
              <button
                style={{ ...ghostButton, padding: '8px 12px', fontSize: 12, whiteSpace: 'nowrap' }}
                onClick={saveCurrentPlan}
                disabled={isSavingPlan}
              >
                {isSavingPlan ? 'Saving…' : 'Save'}
              </button>
              <select
                onChange={async (e) => {
                  const val = e.target.value;
                  if (!val) return;
                  await loadPlanByName(val);
                }}
                style={{
                  padding: '8px 12px',
                  borderRadius: 10,
                  border: '1px solid rgba(255,255,255,0.12)',
                  background: 'rgba(255,255,255,0.05)',
                  color: '#e8ecf1',
                  fontSize: 12,
                  minWidth: 120,
                  flex: '1 1 150px',
                  maxWidth: 200,
                }}
              >
                <option value="">Load Service...</option>
                {services.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          
          {/* Countdown Timer */}
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, padding: 12, background: 'rgba(255,255,255,0.03)', borderRadius: 12, flexWrap: 'wrap' }}>
            <div style={{ fontSize: 12, opacity: 0.7, whiteSpace: 'nowrap' }}>COUNTDOWN TIMER</div>
            <input
              type="number"
              value={countdownSeconds || ''}
              onChange={(e) => setCountdownSeconds(Number(e.target.value) || 0)}
              placeholder="Seconds"
              style={{
                padding: '8px 12px',
                borderRadius: 10,
                border: '1px solid rgba(255,255,255,0.12)',
                background: 'rgba(255,255,255,0.05)',
                color: '#e8ecf1',
                fontSize: 12,
                width: 100,
                minWidth: 80,
              }}
            />
            <button
              style={{ ...buttonStyle, padding: '8px 16px', fontSize: 12, whiteSpace: 'nowrap' }}
              onClick={() => {
                if (countdownSeconds > 0 && !countdownActive) {
                  setCountdownActive(true);
                } else if (countdownActive) {
                  setCountdownActive(false);
                  setCountdownOnOutput(false);
                }
              }}
              disabled={countdownSeconds <= 0}
            >
              {countdownActive ? 'Pause' : 'Start'}
            </button>
            <button
              style={{ ...ghostButton, padding: '8px 12px', fontSize: 12, whiteSpace: 'nowrap' }}
              onClick={() => {
                setCountdownActive(false);
                setCountdownOnOutput(false);
                setCountdownSeconds(0);
                if (previewTitle === 'Countdown') {
                  clearPreview();
                }
                // Clear countdown from output if it's showing
                if (liveTitle === 'Countdown') {
                  sendToOutput({ mode: 'black' });
                }
              }}
            >
              Reset
            </button>
            {countdownActive && (
              <div style={{ fontSize: 18, fontWeight: 700, color: '#667eea', whiteSpace: 'nowrap' }}>
                {formatTime(countdownSeconds)}
              </div>
            )}
          </div>
          <div
            style={{
              marginTop: 10,
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 10,
              padding: 8,
              maxHeight: 260,
              overflowY: 'auto',
              background: 'rgba(255,255,255,0.02)',
            }}
          >
            {playlist.length === 0 ? (
              <div style={{ opacity: 0.6, fontSize: 13, padding: 8 }}>Add songs or verses to plan the service.</div>
            ) : (
              playlist.map((item, idx) => (
                <div
                  key={item.id}
                  style={{
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: 14,
                    padding: 14,
                    marginBottom: 12,
                    background: 'rgba(255,255,255,0.05)',
                    backdropFilter: 'blur(10px)',
                    display: 'grid',
                    gridTemplateColumns: '1fr auto',
                    gap: 12,
                    transition: 'all 200ms ease',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <span
                        style={{
                          fontSize: 11,
                          padding: '2px 6px',
                          borderRadius: 6,
                          background: item.type === 'song' ? 'rgba(124,93,255,0.2)' : 'rgba(76,194,255,0.2)',
                          color: '#e8ecf1',
                          fontWeight: 700,
                          letterSpacing: 0.4,
                        }}
                      >
                        {item.type.toUpperCase()}
                      </span>
                      <span style={{ fontWeight: 700 }}>{item.title}</span>
                    </div>
                    <div
                      style={{
                        marginTop: 6,
                        fontSize: 13,
                        lineHeight: 1.35,
                        opacity: 0.9,
                        whiteSpace: 'pre-wrap',
                      }}
                    >
                      {item.body}
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <button
                      style={{ ...ghostButton, padding: '6px 10px', fontSize: 12 }}
                      onClick={() => playlistSend(item)}
                    >
                      Preview
                    </button>
                    <button
                      style={{ ...ghostButton, padding: '6px 10px', fontSize: 12 }}
                      onClick={() => playlistMove(item.id, -1)}
                      disabled={idx === 0}
                    >
                      ↑
                    </button>
                    <button
                      style={{ ...ghostButton, padding: '6px 10px', fontSize: 12 }}
                      onClick={() => playlistMove(item.id, 1)}
                      disabled={idx === playlist.length - 1}
                    >
                      ↓
                    </button>
                    <button
                      style={{ ...ghostButton, padding: '6px 10px', fontSize: 12 }}
                      onClick={() => playlistRemove(item.id)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
      </div>

      {showSongModal ? (
        <div className="modal-backdrop" onClick={() => setShowSongModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 12, opacity: 0.7 }}>NEW SONG</div>
                <div style={{ fontWeight: 700, fontSize: 18 }}>Create Song</div>
              </div>
              <button style={ghostButton} onClick={() => setShowSongModal(false)}>
                Close
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
              <div>
                <label style={{ fontSize: 12, opacity: 0.7 }}>Title</label>
                <input
                  value={newSong.title}
                  onChange={(e) => setNewSong((prev) => ({ ...prev, title: e.target.value }))}
                  style={{
                    width: '100%',
                    marginTop: 6,
                    padding: 10,
                    borderRadius: 10,
                    border: '1px solid rgba(255,255,255,0.1)',
                    background: 'rgba(255,255,255,0.04)',
                    color: '#e8ecf1',
                  }}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, opacity: 0.7 }}>Author</label>
                <input
                  value={newSong.author}
                  onChange={(e) => setNewSong((prev) => ({ ...prev, author: e.target.value }))}
                  style={{
                    width: '100%',
                    marginTop: 6,
                    padding: 10,
                    borderRadius: 10,
                    border: '1px solid rgba(255,255,255,0.1)',
                    background: 'rgba(255,255,255,0.04)',
                    color: '#e8ecf1',
                  }}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, opacity: 0.7 }}>CCLI</label>
                <input
                  value={newSong.ccli}
                  onChange={(e) => setNewSong((prev) => ({ ...prev, ccli: e.target.value }))}
                  style={{
                    width: '100%',
                    marginTop: 6,
                    padding: 10,
                    borderRadius: 10,
                    border: '1px solid rgba(255,255,255,0.1)',
                    background: 'rgba(255,255,255,0.04)',
                    color: '#e8ecf1',
                  }}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, opacity: 0.7 }}>Tags</label>
                <input
                  value={newSong.tags}
                  onChange={(e) => setNewSong((prev) => ({ ...prev, tags: e.target.value }))}
                  placeholder="comma separated"
                  style={{
                    width: '100%',
                    marginTop: 6,
                    padding: 10,
                    borderRadius: 10,
                    border: '1px solid rgba(255,255,255,0.1)',
                    background: 'rgba(255,255,255,0.04)',
                    color: '#e8ecf1',
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
              <div style={{ fontWeight: 700 }}>Sections</div>
              <button style={ghostButton} onClick={addSongSectionRow}>
                Add Section
              </button>
            </div>

            <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 260, overflowY: 'auto' }}>
              {newSong.sections.map((s, idx) => (
                <div
                  key={idx}
                  style={{
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: 14,
                    padding: 14,
                    background: 'rgba(255,255,255,0.05)',
                    backdropFilter: 'blur(10px)',
                    display: 'grid',
                    gridTemplateColumns: '120px 1fr 80px',
                    gap: 12,
                    alignItems: 'center',
                    transition: 'all 200ms ease',
                  }}
                >
                  <select
                    value={s.type}
                    onChange={(e) => updateSongSection(idx, 'type', e.target.value)}
                    style={{
                      padding: 10,
                      borderRadius: 10,
                      border: '1px solid rgba(255,255,255,0.12)',
                      background: 'rgba(255,255,255,0.06)',
                      color: '#e8ecf1',
                      fontSize: 13,
                      transition: 'all 250ms cubic-bezier(0.4, 0, 0.2, 1)',
                    }}
                  >
                    <option>Verse</option>
                    <option>Chorus</option>
                    <option>Bridge</option>
                    <option>Tag</option>
                    <option>Custom</option>
                  </select>
                  <textarea
                    value={s.lyrics}
                    onChange={(e) => updateSongSection(idx, 'lyrics', e.target.value)}
                    rows={3}
                    style={{
                      width: '100%',
                      padding: 12,
                      borderRadius: 10,
                      border: '1px solid rgba(255,255,255,0.12)',
                      background: 'rgba(255,255,255,0.05)',
                      color: '#e8ecf1',
                      resize: 'vertical',
                      fontSize: 13,
                      transition: 'all 250ms cubic-bezier(0.4, 0, 0.2, 1)',
                    }}
                  />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <input
                      type="number"
                      value={s.section_order}
                      onChange={(e) => updateSongSection(idx, 'section_order', e.target.value)}
                      style={{
                        padding: 10,
                        borderRadius: 10,
                        border: '1px solid rgba(255,255,255,0.12)',
                        background: 'rgba(255,255,255,0.05)',
                        color: '#e8ecf1',
                        fontSize: 13,
                        transition: 'all 250ms cubic-bezier(0.4, 0, 0.2, 1)',
                      }}
                    />
                    <button style={{ ...ghostButton, padding: '6px 10px' }} onClick={() => removeSongSection(idx)}>
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
              <button style={ghostButton} onClick={() => setShowSongModal(false)}>
                Cancel
              </button>
              <button style={buttonStyle} onClick={saveSong}>
                Save Song
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
