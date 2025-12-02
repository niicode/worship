const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  setOutputState: (state) => ipcRenderer.send('set-output-state', state),
  getOutputState: () => ipcRenderer.invoke('get-output-state'),
  onOutputState: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('output-state', handler);
    return () => ipcRenderer.removeListener('output-state', handler);
  },
  db: {
    searchSongs: (term) => ipcRenderer.invoke('db:searchSongs', term),
    getSongSections: (songId) => ipcRenderer.invoke('db:getSongSections', songId),
    addSong: (payload) => ipcRenderer.invoke('db:addSong', payload),
    listVersions: () => ipcRenderer.invoke('db:listVersions'),
    searchVerses: (payload) => ipcRenderer.invoke('db:searchVerses', payload),
    listBooks: (abbr) => ipcRenderer.invoke('db:listBooks', abbr),
    listChapters: (payload) => ipcRenderer.invoke('db:listChapters', payload),
    getChapterVerses: (payload) => ipcRenderer.invoke('db:getChapterVerses', payload),
    getVerseRange: (payload) => ipcRenderer.invoke('db:getVerseRange', payload),
  },
  media: {
    list: () => ipcRenderer.invoke('media:list'),
    pickAndImport: () => ipcRenderer.invoke('media:pickImport'),
  },
  bible: {
    importLocalJson: () => ipcRenderer.invoke('bible:importLocalJson'),
    importLocalFolders: () => ipcRenderer.invoke('bible:importLocalFolders'),
  },
  plan: {
    list: () => ipcRenderer.invoke('plan:list'),
    save: (payload) => ipcRenderer.invoke('plan:save', payload),
    load: (name) => ipcRenderer.invoke('plan:load', name),
    delete: (name) => ipcRenderer.invoke('plan:delete', name),
  },
  services: {
    save: (payload) => ipcRenderer.invoke('plan:save', payload),
    load: (name) => ipcRenderer.invoke('plan:load', name),
    list: () => ipcRenderer.invoke('plan:list', name),
    delete: (name) => ipcRenderer.invoke('plan:delete', name),
  },
});
