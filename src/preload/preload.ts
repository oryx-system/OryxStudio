import { contextBridge, ipcRenderer } from 'electron';
import type { OryxApi, StudioTag } from '../shared/types';

const api: OryxApi = {
  app: {
    mode: () => ipcRenderer.invoke('app:mode')
  },
  project: {
    current: () => ipcRenderer.invoke('project:current'),
    new: (options) => ipcRenderer.invoke('project:new', options),
    open: () => ipcRenderer.invoke('project:open'),
    save: () => ipcRenderer.invoke('project:save'),
    saveAs: () => ipcRenderer.invoke('project:saveAs'),
    validate: () => ipcRenderer.invoke('project:validate')
  },
  studio: {
    layout: {
      get: () => ipcRenderer.invoke('studio:layout:get'),
      save: (layout) => ipcRenderer.invoke('studio:layout:save', layout),
      reset: () => ipcRenderer.invoke('studio:layout:reset')
    },
    commands: {
      list: () => ipcRenderer.invoke('studio:commands:list'),
      execute: (commandId) => ipcRenderer.invoke('studio:commands:execute', commandId)
    },
    search: {
      global: (query) => ipcRenderer.invoke('studio:search:global', query)
    }
  },
  editor: {
    preferences: {
      get: () => ipcRenderer.invoke('editor:preferences:get'),
      save: (preferences) => ipcRenderer.invoke('editor:preferences:save', preferences)
    },
    library: {
      getPreferences: () => ipcRenderer.invoke('editor:library:getPreferences'),
      savePreferences: (preferences) => ipcRenderer.invoke('editor:library:savePreferences', preferences)
    },
    presets: {
      list: () => ipcRenderer.invoke('editor:presets:list'),
      apply: (element, presetId, tagName) => ipcRenderer.invoke('editor:presets:apply', element, presetId, tagName)
    }
  },
  deploy: {
    createBundle: (profileId) => ipcRenderer.invoke('deploy:createBundle', profileId)
  },
  license: {
    load: () => ipcRenderer.invoke('license:load'),
    current: () => ipcRenderer.invoke('license:current'),
    verify: () => ipcRenderer.invoke('license:verify')
  },
  connections: {
    list: () => ipcRenderer.invoke('connections:list'),
    save: (connections) => ipcRenderer.invoke('connections:save', connections),
    test: (connectionId) => ipcRenderer.invoke('connections:test', connectionId)
  },
  recipes: {
    save: (recipes) => ipcRenderer.invoke('recipes:save', recipes)
  },
  resources: {
    save: (resources) => ipcRenderer.invoke('resources:save', resources),
    importFile: () => ipcRenderer.invoke('resources:importFile')
  },
  scripts: {
    list: () => ipcRenderer.invoke('scripts:list'),
    save: (scripts) => ipcRenderer.invoke('scripts:save', scripts),
    listSnippets: () => ipcRenderer.invoke('scripts:listSnippets'),
    test: (request) => ipcRenderer.invoke('scripts:test', request)
  },
  security: {
    saveUsers: (users) => ipcRenderer.invoke('security:saveUsers', users)
  },
  tags: {
    list: () => ipcRenderer.invoke('tags:list'),
    save: (tags) => ipcRenderer.invoke('tags:save', tags),
    saveGroups: (groups) => ipcRenderer.invoke('tags:saveGroups', groups),
    write: (name, value, signature) => ipcRenderer.invoke('tags:write', name, value, signature),
    subscribe: (callback: (tags: StudioTag[]) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, tags: StudioTag[]) => callback(tags);
      ipcRenderer.on('tags:update', listener);
      return () => ipcRenderer.removeListener('tags:update', listener);
    },
    importCsv: (csv) => ipcRenderer.invoke('tags:importCsv', csv),
    exportCsv: () => ipcRenderer.invoke('tags:exportCsv'),
    validateAddress: (address, connectionId) => ipcRenderer.invoke('tags:validateAddress', address, connectionId),
    suggestObjects: (tagNames) => ipcRenderer.invoke('tags:suggestObjects', tagNames)
  },
  screens: {
    list: () => ipcRenderer.invoke('screens:list'),
    get: (id) => ipcRenderer.invoke('screens:get', id),
    save: (screen) => ipcRenderer.invoke('screens:save', screen),
    create: (name, screenType) => ipcRenderer.invoke('screens:create', name, screenType),
    duplicate: (screenId) => ipcRenderer.invoke('screens:duplicate', screenId),
    rename: (screenId, name) => ipcRenderer.invoke('screens:rename', screenId, name),
    delete: (screenId) => ipcRenderer.invoke('screens:delete', screenId),
    setType: (screenId, screenType) => ipcRenderer.invoke('screens:setType', screenId, screenType)
  },
  symbols: {
    list: () => ipcRenderer.invoke('symbols:list'),
    save: (symbols) => ipcRenderer.invoke('symbols:save', symbols),
    createInstance: (symbolId, screenId, tagPrefix) => ipcRenderer.invoke('symbols:createInstance', symbolId, screenId, tagPrefix),
    createFromSelection: (screenId, elementIds, name) => ipcRenderer.invoke('symbols:createFromSelection', screenId, elementIds, name),
    createWizardInstance: (request) => ipcRenderer.invoke('symbols:createWizardInstance', request),
    favorites: {
      list: () => ipcRenderer.invoke('symbols:favorites:list'),
      save: (favorites) => ipcRenderer.invoke('symbols:favorites:save', favorites)
    },
    preview: {
      render: (symbolId) => ipcRenderer.invoke('symbols:preview:render', symbolId)
    }
  },
  templates: {
    list: () => ipcRenderer.invoke('templates:list'),
    apply: (templateId, screenId) => ipcRenderer.invoke('templates:apply', templateId, screenId)
  },
  validation: {
    run: () => ipcRenderer.invoke('validation:run'),
    exportEvidence: () => ipcRenderer.invoke('validation:exportEvidence')
  },
  preview: {
    start: () => ipcRenderer.invoke('preview:start'),
    stop: () => ipcRenderer.invoke('preview:stop'),
    status: () => ipcRenderer.invoke('preview:status')
  },
  runtime: {
    start: () => ipcRenderer.invoke('runtime:start'),
    stop: () => ipcRenderer.invoke('runtime:stop'),
    status: () => ipcRenderer.invoke('runtime:status'),
    diagnostics: () => ipcRenderer.invoke('runtime:diagnostics'),
    health: () => ipcRenderer.invoke('runtime:health'),
    backup: {
      create: () => ipcRenderer.invoke('runtime:backup:create'),
      verify: () => ipcRenderer.invoke('runtime:backup:verify')
    },
    recipes: {
      apply: (request) => ipcRenderer.invoke('runtime:recipes:apply', request)
    }
  },
  auth: {
    login: (username, password) => ipcRenderer.invoke('auth:login', username, password),
    logout: () => ipcRenderer.invoke('auth:logout'),
    current: () => ipcRenderer.invoke('auth:current'),
    changePassword: (currentPassword, nextPassword) => ipcRenderer.invoke('auth:changePassword', currentPassword, nextPassword),
    lockUser: (userId) => ipcRenderer.invoke('auth:lockUser', userId),
    unlockUser: (userId) => ipcRenderer.invoke('auth:unlockUser', userId)
  },
  audit: {
    list: () => ipcRenderer.invoke('audit:list'),
    export: (format) => ipcRenderer.invoke('audit:export', format),
    verify: () => ipcRenderer.invoke('audit:verify'),
    review: (scope, comment, result) => ipcRenderer.invoke('audit:review', scope, comment, result),
    listReviews: () => ipcRenderer.invoke('audit:listReviews'),
    exportReview: () => ipcRenderer.invoke('audit:exportReview')
  },
  records: {
    list: () => ipcRenderer.invoke('records:list'),
    get: (id) => ipcRenderer.invoke('records:get', id),
    export: (format) => ipcRenderer.invoke('records:export', format),
    verify: () => ipcRenderer.invoke('records:verify'),
    exportTamperReport: () => ipcRenderer.invoke('records:exportTamperReport')
  },
  signatures: {
    list: () => ipcRenderer.invoke('signatures:list'),
    sign: (recordId, request) => ipcRenderer.invoke('signatures:sign', recordId, request)
  },
  alarms: {
    list: () => ipcRenderer.invoke('alarms:list'),
    ack: (eventId, signature) => ipcRenderer.invoke('alarms:ack', eventId, signature),
    rules: () => ipcRenderer.invoke('alarms:rules'),
    saveRules: (rules) => ipcRenderer.invoke('alarms:saveRules', rules)
  },
  trends: {
    save: (trends) => ipcRenderer.invoke('trends:save', trends)
  },
  history: {
    query: (tagNames, from, to) => ipcRenderer.invoke('history:query', tagNames, from, to)
  }
};

contextBridge.exposeInMainWorld('oryx', api);
