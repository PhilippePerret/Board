class Project {

  
  static get current(){ return this._current}
  static set current(p){
    this._current = p
    this.markCurrentProject.textContent = p?.title ?? ""
    ServicePanel.commonPanel?.refresh()
    ServicePanel.customPanel?.refresh()
  }
  static get markCurrentProject(){
    return this._markcurproj || (this._markcurproj = DGet('#current-project-mark'))
  }

  /**
   * Chargement de tous les projets
   * ------------------------------
   * On remonte les données de tous les projets + leur ordre, 
   * défini dans appdata['projects-in']
   */
  static initAllProjects(projectsData){ D.on && D.trace(projectsData)
    // Note : les projest sont remontés classés
    this.sortedProjects = projectsData
    this.sortedProjects.map(dataProjet => {
      new Project(dataProjet).buildCard()
    })
    message(getMsg('current-projects-displayed'))
    App.selectLastProjectIfRequired()
    // Maintenant que les projets sont affichés, on peut chercher les
    // tâches qu'ils peuvent avoir
    this.getTachesProjects()
    this.getTodosProjects()
  } 
  
  static getTachesProjects(){
    this.eachAsync('getTachesAndSetBadges', 'setTodoistBadge')
  }

  // Pastilles des tâches todo, projet après projet
  static getTodosProjects(projets = [...Object.values(this.ensureProjects)]){
    const projet = projets.shift()
    if (!projet) return
    projet.getTodosAndSetBadge(() => this.getTodosProjects(projets))
  }

  /**
   * Boucler sur les projets avec une méthode asynchrone
   * 
   * Cas concret : après le chargement de tous les projets, 
   * ils doivent chacun leur tour relever leurs tâches et
   * renseigner leur badge.
   * 
   * +method+ est la méthode asynchrone envoyant la requête :
   *    Todoist.todayTaskForNotInter(projet, callback)
   * Toute +method+ doit recevoir ces deux arguments. Le 
   * callback, ici, sera mis à eachAsync.
   * 
   * +methodRetour+ est la méthode synchrone qui doit traiter
   * Le retour. Elle doit recevoir en argument le retour tel
   * qu'il est remonté.
   */
  static eachAsync(method, methodOnRetour, projet, retour) {
    if (projet) {
      // synchro
      // console.info("Au retour, appel de '%s' sur e%s'", methodOnRetour, projet.title)
      if ('function' == typeof projet[methodOnRetour]) {
        projet[methodOnRetour].call(projet, retour)
      } else {
        methodOnRetour(projet, retour)
      }
    }
    // on prend le projet suivant pour le traiter
    // async
    const nextProjet = this.nextAsyncProject()
    if ( nextProjet ) { // Il reste des projets
      const callback = this.eachAsync.bind(this, method, methodOnRetour, nextProjet)
      // console.info("Appel de '%s' sur '%s'", method, nextProjet.title)
      if ('function' == typeof nextProjet[method]) {
        nextProjet[method].call(nextProjet, callback)
      } else {
        method(nextProjet, callback)
      }
    } else {
      // Plus de projet
      // on nettoie
      delete this.eachAsyncProjects
      Spinner.stop()
    }
  } 
  static nextAsyncProject(){
    if (undefined == this.eachAsyncProjects) {
      this.eachAsyncProjects = [...Object.values(this.ensureProjects)]
    }
    return this.eachAsyncProjects.pop()
  }

  // Boucler une méthode sur tous les projets
  static mapAll(method) {
    if ('string' == typeof method) {
      this.sortedProjects.map(projet => projet[methdod].call(projet))
    } else {
      this.sortedProjects.map(projet => method(projet))
    }
  }

  // 
  /**
   * === CRÉATION D'UN NOUVEAU PROJET ===
   * 
   * Appelé quand on clique sur le bouton "+"
   * 
   * La fonction affiche un panneau indiquant qu'il faut choisir le projet
   * dans le Finder puis cliquer "OK" pour le prendre en compte.
   */
  static addProject(){ D.on && D.trace()
    reset()
    new ConfirmDialog({
        title: getMsg('importing-new-project')
      , message: getMsg('select-project-folder-and-ok')
      , width: '580px'
      , ouiBtn: {name: getMsg('OK'), onclick: this.onProjectSelectedInFinder.bind(this), width: '160px'}
      , midBtn: {name: getMsg('archives…'), onclick: ProjectArchives.chooseArchivedProject.bind(ProjectArchives), enable: App.getData('projects-out').length > 0}
      , nonBtn: {name: getMsg('Cancel'), onclick: null, width: '160px'}
    }).show()
  }

  /**
   * Fonction appelée par le bouton "Data"
   * 
   * Édition des data du projet courant
   */
  static editData(){
    if (this.current) {
      this.current.editData.call(this.current)
    } else {
      // Ne devrait pas arriver
      erreur(getErr('no-current-projet'))
    }
  }

  /**
   * Fonction appelée par le bouton "Recharger les données"
   *
   * Recharge et applique les données persistantes (fichier YAML) du
   * projet courant.
   */
  static reloadData(){
    if (this.current) {
      this.current.reloadData.call(this.current)
    } else {
      erreur(getErr('no-current-projet'))
    }
  }

  // Sélection du projet dans le Finder
  static onProjectSelectedInFinder(){
    server.send({action: 'getInfoFinderSelection', type: 'folder', no_raise: true}, this.onRetourInfoFinderProjet.bind(this))
  }
  static onRetourInfoFinderProjet(retour){
    // console.info("Retour : ", retour)
    if (retour.data.ok === false) {
      if (retour.data.error == 'not-a-folder') return error(getErr('folder-required'))
      else if (retour.data.error == 'no-selection') return error(getErr('project-folder-not-selected'))
    }
    const projet = new Project(Object.assign(retour.data, {
        id: uniqId()
      , title: retour.data.name
      , workTime: 0
    }))
    new TextFieldDialog({
        title: getMsg('new-project-name')
      , message: getMsg('name-to-give-to-project')
      , defaultValue: retour.data.name
      , ouiBtn: {name: getMsg('Apply'), onclick: this.buildCardNewProject.bind(this, projet.id)}
    }).show()
    // Pour définir le titre à donner
  }
  static buildCardNewProject(idProject, title){
    const projet = Project.get(idProject)
    // console.log("idProjet", idProject, "projectName", projectName, "projet", projet)
    projet.title = title
    projet.buildCard()
    const confirm = new ConfirmDialog({
        title: getMsg('confirming-import')
      , message: getMsg('click-button-if-data-ok', getMsg('Import'))
      , ouiBtn: {name: getMsg('Import'), onclick: projet.save.bind(projet), w: '160px'}
      , nonBtn: {name: getMsg('Cancel'), w: '160px'}
      , unscrimmed: true

    }).show()
  }


  // Pour afficher et masquer les boutons du projet sélectionné
  static affProjectButtons(){
    this.divButtons.classList.remove('invisible')
    this.reloadBtn.classList.toggle('invisible', !this.current?.dataEdited)
    Service.showCommonPanel()
  }
  static maskProjectButtons(){
    this.divButtons.classList.add('invisible')
    Service.maskCommonPanel()
  }
  static get divButtons(){return this._dbutons || (this._dbutons = DGet('span#project-buttons')) }
  static get reloadBtn(){return this._reloadBtn || (this._reloadBtn = DGet('#btn-reload-project-data')) }

  /**
   * Méthode pour retirer le projet (appelé par le bouton moins)
   * 
   * Deux solutions : soit archiver le projet, soit le retirer complètement
   */
  static removeCurrentProject(projet){
    projet = this.current
    if (!projet) return error(getErr('select-project-to-what', getMsg('sustract')))
    new ConfirmDialog({
        title: getMsg('confirming-project-substract')
      , width: '660px'
      , message: getMsg('expli-retrait-projet', projet.title)
      , ouiBtn: {name: `${svg('archive', 'btn')}Archiver`, onclick: projet.archive.bind(projet)}
      , midBtn: {name: `${svg('bagx','btn')}Retirer`, onclick: projet.remove.bind(projet)}
      , nonBtn: {name: getMsg('Cancel')}
    }).show()
  }

  /**
   * Appelée quand on clique sur une carte de projet
   */
  static onSelect(projet){
    const same = (projet.id === this.current?.id)
    this.current && this.deselect(this.current)
    same || this.select(projet)
  }

  static select(projet){
    projet.obj.classList.add('selected')
    this.current = projet
    this.affProjectButtons()
    App.rememberLastProjectIfRequired(projet)
  }
  static deselect(projet){
    projet.obj.classList.remove('selected')
    this.current = null
    this.maskProjectButtons()
  }
  
  static get container(){ return this._container || (this._container = DGet('#project-cards-container'))}
  static get standbyContainer(){return this.stdbycont || (this.stdbycont = DGet('#standby-project-container'))}

  static get ensureProjects() {
    return this._projects ?? (this._projects = {})
  }
  static get(idProject){
    return this.ensureProjects[idProject]
  }
  static add(project){
    Object.assign(this.ensureProjects, {[project.id]: project})
  }
  static remove(idProject){
    if (idProject.id) idProject = idProject.id
    delete this.ensureProjects[idProject]
    if (this.current?.id  == idProject) this.constructor.deselect(this.current)
    message(getMsg('project-substracted'))
  }



  // ---- Pour déplacer le projet couvant
  static moveCurrentToLeft(){
    const proj = this.current
    proj.obj.parentNode.insertBefore(proj.obj, proj.obj.previousSibling)
    App.updateData('projects-in')
  }
  static moveCurrentToRight(){
    const proj = this.current
    proj.obj.parentNode.insertBefore(proj.obj, proj.obj.nextSibling?.nextSibling)
    App.updateData('projects-in')
  }
  // Retourne le nouvel ordre
  static getProjectsOrder(){
    const actifs  = DGetAll('div.project', this.container).map( div => div.dataset.projectId)
    const standby = DGetAll('div.project', this.standbyContainer).map( div => div.dataset.projectId)
    return [...actifs, ...standby]
  }


  constructor(data){ D.on && D.trace(data)
    // console.log("data", data)
    PROJECT_DATA.forEach(dprop => this[dprop.id] = data[dprop.id])
    this.data = data
    if (!this.id ) this.id = uniqId()
    if (!this.title) this.title = getErr('--untitled-project--')
    if (!this.path ) raise("[SYSTEM] Le path du projet est obligatoire.")
    this._savedPath = this.path
    if (!this.services) this.services = {startup: [], others: []}
    this.constructor.add(this)
    if (undefined == this.card_path) {
      this.card_path = [App.getData('support_folder'), 'project-cards', `${this.id}.yaml`].join('/')
      this.data.card_path = this.card_path
      // console.info("card_path mise à %s", this.card_path)
    }
    if (undefined == this.collapsed) {
      this.collapsed = false
    }
    // Purement une marque de session (jamais persistée) : le bouton
    // "Rafraîchir les données du projet" (#btn-reload-project-data) ne
    // devient visible qu'après un passage par le service 'edit-projet'
    // (édition manuelle du YAML) — cf. Project.affProjectButtons/ServiceData.js.
    this.dataEdited = false
    this.initServices()
    
  }

  get(key){ return this[key] ?? this.data[key] ?? (this.service_data && this.service_data[key])}

  /**
   * Met la valeur de la propriété +key+ à +val+
   * 
   * @param callback  Soit true, soit la fonction à appeler après l'enregistrement
   */
  set(key, val, callback = false){ // ça part du principe que s'il faut enregistrer, il faut un callback

    // Peut-être que plus tard il ne faudra pas le faire.
    if ( val === '') val = null

    if (TBL_PROJECT_DATA[key]) {
      this[key] = val
    } else {
      // <= Ça n'est pas une donnée "officielle" de projet
      // => On l'enregistre comme donnée service (dans service_data)
      this.service_data = this.service_data ?? {}
      Object.assign(this.service_data, {[key]: val})
    }

    // On applique tout de suite
    this.apply(key, val)

    callback && this.save(callback)
  }

  // Pour appliquer tout de suite le choix
  apply(id, value) {
    switch(id){
      case 'title':
        this.displayTitle()
        break
      case 'path':
        this.displayPath()
        break
      case 'todoist_id':
        this.todoistImg.src = `images/todoist${this.todoistBadgeByTasks()}.png`
        break
      case 'background':
        this.setBackground(undefined, value)
        break
      case 'icon':
        this.obj.querySelector('img.project-icon')?.remove()
        if (value) this.obj.insertBefore(this.buildIcon(), this.obj.firstChild)
        break
    }
  }


  initServices(){
    this.services.startup = (this.services.startup ?? []).map(ds => new Service(Object.assign({}, ds, {type: 'startup'})))
    this.services.others  = (this.services.others  ?? []).map(ds => new Service(Object.assign({}, ds, {type: 'others'})))
  }

  // Retourne le chemin absolu d'un chemin relatif au projet
  getFullPath(relPath, prefix = '') {
    if (relPath.startsWith('.')) relPath = relPath.slice(1)
    if (relPath.startsWith('/')) relPath = relPath.slice(1)
    return `${prefix}${this.path}/${relPath}`
  }

  lockSave(){ this._saveLocked = true }
  unlockSave(){
    this._saveLocked = false
    const callbacks = this._pendingSaveCallbacks
    this._pendingSaveCallbacks = null
    if (callbacks && callbacks.length) {
      // callback peut valoir true (cf. Project#set(key, val, true), pas une
      // fonction) — même garde que Project#afterSave.
      this.save(() => callbacks.forEach(cb => 'function' == typeof cb && cb()))
    }
  }

  save(callback){
    // Verrouillé : rien pendant la définition d'un service (ServiceDefiner),
    // uniquement pour bloquer un save EXTERNE (ex. Reminder.poll qui
    // réactiverait un projet en veille pendant que ses services se
    // définissent) — mis en file, rejoué en un seul save réel groupé au
    // déverrouillage.
    if (this._saveLocked) {
      this._pendingSaveCallbacks = this._pendingSaveCallbacks || []
      if (callback) this._pendingSaveCallbacks.push(callback)
      return
    }
    if (this._savedPath && this.path && this.path !== this._savedPath) {
      this.replacePathInData(this._savedPath, this.path)
    }
    this._savedPath = this.path
    const newData = {}
    PROJECT_DATA.map(d => d.id).forEach(prop => {
      if (prop === 'services') {
        newData.services = {
            startup: (this.services?.startup ?? []).map(s => s.toPersistData())
          , others:  (this.services?.others  ?? []).map(s => s.toPersistData())
        }
      } else {
        newData[prop] = this[prop]
      }
    })
    server.send(
        {action: "save-project", data: newData}
      , this.afterSave.bind(this, callback))
  }
  // Changement du path du projet : actualisation de toutes ses données (issue #86)
  replacePathInData(oldPath, newPath){
    const repl = (v) => {
      if ('string' == typeof v) {
        return (v === oldPath || v.startsWith(`${oldPath}/`)) ? newPath + v.slice(oldPath.length) : v
      } else if (Array.isArray(v)) {
        return v.map(repl)
      } else if (v && 'object' == typeof v && v.constructor === Object) {
        return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, repl(x)]))
      }
      return v
    }
    PROJECT_DATA.map(d => d.id).forEach(prop => {
      if (['id', 'path', 'services'].includes(prop)) return
      this[prop] = repl(this[prop])
    })
    ;[...(this.services?.startup ?? []), ...(this.services?.others ?? [])].forEach(s => {
      s.params = repl(s.params)
      if (s.fixed) s.fixed = repl(s.fixed)
    })
  }

  afterSave(callback, retour){
    // console.log("retour Project.afterSave et callback", retour, callback)
    if (retour.data?.newProjectsIn) App.setData('projects-in', retour.data.newProjectsIn)
    message(getMsg('project-saved-success', [this.title, heureCourante()]))
    callback && 'function' == typeof callback && callback()
  }

  editData(){
    historize("-> Project.editData", this)
    // On récupère les propriétés éditable, en injectant leur valeur
    const props = PROJECT_DATA
    .filter(prop => prop.editable)
    .map(prop => {
      return Object.assign({}, prop, {value: this.get(prop.id)})
    })
    // Ajouter les service_data s'il y en a
    var serviceData
    if ( this.service_data ) {
      for(var id in this.service_data) {
        var value = this.service_data[id]
        const type = getTypeFrom(value)
        props.push({id, type, value, name: id})
      }
    }

    // Snapshot pris avant toute ouverture du panneau de services (lui-même
    // ré-ouvrable plusieurs fois) : ServiceVisibilityPanel#onApply ne fait
    // que modifier ces propriétés en mémoire (+ prévisualiser sur les
    // panneaux réels) — jamais de save() propre — pour que "Annuler" ici
    // les restaure et que "Save" les persiste avec le reste (this.save()
    // dans onSaveEditedData couvre tout PROJECT_DATA, donc ces deux
    // propriétés aussi).
    const originalIncludedServices = this.included_services
    const originalExcludedServices = this.excluded_services

    const dataConfDial = {
      id:         `project-${this.id}-panel-data`
      , title:    getMsg('title-data-of-project', this.title)
      , width:    '1100px'
      , props:    props
      , projet:   this
      , ouiBtn:   {name: getMsg('Save'), onclick: this.onSaveEditedData.bind(this)}
      , midBtn:   {name: getMsg('services-visibility-btn'), keep: true, onclick: () => new ServiceVisibilityPanel(this).show()}
      , nonBtn:   {name: getMsg('Cancel'), onclick: () => {
          this.included_services = originalIncludedServices
          this.excluded_services = originalExcludedServices
          ServicePanel.commonPanel?.refresh()
          ServicePanel.customPanel?.refresh()
        }}
    }
    new ConfigDialog(dataConfDial).show()
  }

  onSaveEditedData(modos) {
    // console.log("Données projets à modifier", modos)
    modos.forEach(modo => this.set(modo.id, modo.value))
    this.save()
  }

  reloadData(){
    server.send({action: 'load-yaml-file', path: this.card_path}, this.afterReloadData.bind(this))
  }
  afterReloadData(retour){
    const data = retour.data
    ;[...(this.services?.startup ?? []), ...(this.services?.others ?? [])].forEach(s => Service.remove(s.uuid ?? s.id))
    PROJECT_DATA.forEach(dprop => this[dprop.id] = data[dprop.id])
    this.data = data
    this._savedPath = this.path
    if (!this.services) this.services = {startup: [], others: []}
    this.initServices()
    this.buildCard()
    this.constructor.select(this)
    message(true, getMsg('project-data-reloaded', [this.title]))
  }

  /**
   * Pour mettre le projet en stand-by ou le réactiver
   */
  standbyize(ev){
    if (ev.type == 'mouseup' || ev.type == 'fake-mouseup'){
      this.collapsed = !this.collapsed
      const container = this.constructor[this.collapsed?'standbyContainer':'container']
      container.append(this.obj)
      App.updateData('projects-in')
      this.set('collapsed', this.collapsed, true)
      this.obj.classList[this.collapsed?'add':'remove']('collapsed')
      if (this.collapsed && this.constructor.current === this) {
        this.constructor.deselect(this)
        App.getData('remember-last-project') === true && App.setData('last-project', '', true)
      }
      ev.type == 'mouseup' && stopEvent(ev)
    } else if (ev.type == 'mousedown') {
      stopEvent(ev)
    }
    this.collapsed || this.onReactivation()
  }
  // Réactiver un projet en standby
  reactive(){
    this.collapsed = true
    this.standbyize({type: 'fake-mouseup'})
  }
  onReactivation(){
    console.log("this.tasks", this.tasks)
    if (this.tasks){
      this.setNombreTachesInBadge(this.tasks.length)
    } else {
      this.getTachesAndSetBadges(this.setTodoistBadge.bind(this))
    }
  }

  /**
   * Quand on clique sur le bouton de démarrage, on doit lancer tous
   * les services de démarrage
   */
  startStartupServices(ev){
    if (undefined == this.startupservices) this.startupservices = [...this.services.startup].reverse()
    const startupservice = this.startupservices.pop()
    if (startupservice) {
      message(getMsg('running-service-x', startupservice.name))
      startupservice.exec(this, null /* event */, this.startStartupServices.bind(this))
    } else {
      this.startupservices = undefined
      message(getMsg('ending-startup-project-x', this.title))
    }
    return stopEvent(ev)
  }

  /* Modification du titre (click sur titre) */
  modifyTitle(ev, aryData) {
    if (this.collapsed) return stopEvent(ev)
    if (undefined == aryData) {
      stopEvent(ev)
      new TextFieldDialog({
          title: getMsg('modifying-project-title')
        , message: getMsg('name-to-give-to-project')
        , defaultValue: this.title
        , ouiBtn: {name: getMsg('Apply'), onclick: this.modifyTitle.bind(this, null)}
      }).show()
      return false
    } else {
      // Enregistrement du titre
      this.title = aryData
      this.displayTitle()
      this.save()
    }
  }

  // Report du titre sur la fiche et sur la marque du projet courant
  displayTitle(){
    if (this.divTitle) this.divTitle.textContent = this.title
    if (this.constructor.current === this) this.constructor.markCurrentProject.textContent = this.title
  }

  // Report du path sur la fiche (et de l'icône, relative au path)
  displayPath(){
    if (this.divPath) this.divPath.textContent = this.path
    if (this.icon && this.obj) {
      this.obj.querySelector('img.project-icon')?.replaceWith(this.buildIcon())
    }
  }

  /**
   * Pour actualiser et/ou enregistrer la liste des labels
   * 
   * @param label [String] Le label choisi
   */
  updateLabelList(label){
    // On passe juste par ici pour actualiser la liste des labels (ordre)
    var labels = this.get('github_labels')?.split(',') || []
    const initLabel = JSON.parse(JSON.stringify(labels))
    labels = labels.reduce((accu, curLabel) => {
      if (accu.indexOf(curLabel) < 0 && curLabel != label) accu.push(curLabel)
      return accu
    }, [])
    labels.unshift(label)
    console.log("-> updateLabelList Nouvelle liste de labels", {
      ancienne: initLabel, label: label, nouvelle: labels
    })
    this.set('github_labels', labels.join(','), true)
  }

  /**
   * 
   * === MÉTHODES D'AJOUT DES SERVICES ===
   */
  addStartupService(service){
    this.preAddService(service, 'startup')
  }
  addOtherService(service){
    this.preAddService(service, 'others')
  }
  preAddService(service, where){
    // console.log("-> preAddService", service)
    service = service.duplicateService()
    service.define(this, this.addService.bind(this, service, where))
  }
  addService(service, where /* others ou startup */){
    service.type = where
    this.services[where].push(service)
    const card = this.getServiceCard(service)
    if (where == 'startup') {
      // Premier service au démarrage ajouté en direct (glisser-déposer, pas
      // au chargement) : le bouton "GO !" et son conteneur n'existent pas
      // encore (buildCard() ne les crée que si hasStartup était vrai AU
      // CHARGEMENT) — on les construit ici à la demande, une seule fois.
      this.buildStartupContainer()
      this.divSServices.appendChild(card)
    } else {
      this.othersField.appendChild(card)
    }
    this.save()
  }

  getServiceCard(service){
    return service.projectCard(this)
  }

  // Construit le bouton "GO !" + son conteneur masqué (révélé par
  // meta+clic, cf. _dev/Manuel/adocs/_TODO_.adoc) — qui reçoit les cartes des
  // services au démarrage. Idempotent, pour être appelable aussi bien depuis
  // buildCard() (chargement, services déjà présents) que depuis addService()
  // (premier ajout en direct).
  buildStartupContainer(){
    if (this.startupContainer) return this.startupContainer
    const startupContainer = DCreate('DIV', {id:`${this.obj.id}-startup-container`, class:'startup-services', role: 'group'})
    const divSServices = DCreate('DIV', {id:`${this.obj.id}-startup-services`, class: 'startup-services-panel hidden', role: 'group'})
    const divBtnStartup = DCreate('DIV', {class:'service'})
    this.btnStartup = DCreate('DIV', {text: getMsg('GO!'), id:`${this.obj.id}-btn-startup`, class:'name'})
    divBtnStartup.appendChild(this.btnStartup)
    startupContainer.appendChild(divBtnStartup)
    startupContainer.appendChild(divSServices)
    this.startupField.appendChild(startupContainer)
    // → survol : astuce dans le footer (message(), pas un div sous le bouton)
    listen(startupContainer, 'click', ev => {
      if (!ev.metaKey) return
      divSServices.classList.toggle('hidden')
    })
    // → meta+clic sur GO lui-même : révèle seulement, ne lance rien
    listen(this.btnStartup, 'click', ev => {
      if (ev.metaKey) return
      this.startStartupServices()
    })
    this.startupContainer = startupContainer
    this.divSServices = divSServices
    return startupContainer
  }

  /**
   * SUPPRIMER UN SERVICE
   * ---------------------
   */
  removeServiceFromListe(){
    const service = this.draggedService
    service.projectCard.remove()
    message(getMsg('service-x-substracted', service.uuid))
    this.services[service.type] = this.services[service.type].filter(s => s.uuid != service.uuid)
    Service.remove(service.uuid)
    // Plus aucun service au démarrage : le bouton "GO !" (et son conteneur)
    // n'a plus lieu d'être — le retirer, et remettre à zéro les références
    // pour que buildStartupContainer() le reconstruise proprement si un
    // service au démarrage est réattaché ensuite.
    if (service.type == 'startup' && this.services.startup.length == 0 && this.startupContainer) {
      this.startupContainer.remove()
      this.startupContainer = null
      this.divSServices = null
      this.btnStartup = null
    }
    this.save()
  }

  /**
   * RÉORDONNER LES SERVICES D'UNE LISTE (startup ou others)
   * --------------------------------------------------------
   * Appelée au dragend d'un réordonnement (Service.js#observeServiceCard) :
   * le DOM a déjà été déplacé pendant le survol (dragover), il ne reste
   * qu'à faire correspondre this.services[where] à cet ordre.
   */
  persistServiceOrder(where){
    const container = where == 'startup' ? this.divSServices : this.othersField
    if (!container) return
    const orderedUuids = Array.from(container.children)
      .map(el => el.id?.replace('service-', ''))
      .filter(Boolean)
    this.services[where].sort((a, b) => orderedUuids.indexOf(a.uuid) - orderedUuids.indexOf(b.uuid))
    this.save()
  }

  buildIcon(){
    const iconPath = `file://${this.path}/${this.icon}`
    const icon = DCreate('IMG', {src: iconPath, class:'project-icon', style: 'width:32px;float:left;margin-right:0.4em'})
    return icon
  }

  buildCard(){
    const oldParent = this.obj?.parentNode
    const oldNext   = this.obj?.nextSibling
    if (this.obj) {
      this.obj.remove()
      // cf. removeServiceFromListe() : évite que buildStartupContainer() réutilise l'ancien conteneur détaché
      this.startupContainer = null
      this.divSServices = null
      this.btnStartup = null
    }
    const divId = `project-${this.id}`
    this.divId = divId
    const div = DCreate('DIV', {id: divId, class: 'project', role: 'group'})
    if (this.collapsed) div.classList.add('collapsed')
    div.dataset.projectId = this.id
    if (this.background) {
      this.setBackground(div, this.background)
    }
    this.obj = div
    if (this.icon){
      div.appendChild(this.buildIcon())
    }

    // Bouton Todoist
    this.todoistCont = DCreate('DIV', {style:'width:32px;', class:'todoist fright discret'})
    this.tasksBadge = DCreate('DIV', {class: 'badge fright hidden'})
    this.todoistCont.appendChild(this.tasksBadge)
    this.todoistImg = DCreate('IMG', {src: `images/todoist${this.todoistBadgeByTasks()}.png`, class:'picto', title: getMsg('todoist-tasks')})
    this.todoistCont.appendChild(this.todoistImg)
    div.appendChild(this.todoistCont)

    // Pastille des tâches todo (côté opposé à Todoist)
    this.todoBadge = DCreate('DIV', {class: 'badge todo-badge hidden'})
    div.appendChild(this.todoBadge)

    // Bouton Standby
    this.standbyBtn = DCreate('IMG', {src: 'images/pile.svg', class:'picto standby-btn'})
    div.appendChild(this.standbyBtn)

    const tit = DCreate('DIV', {id: `${divId}-title`, class:'title', text: this.title, title: getMsg('click-to-modify-title'), style: 'display:inline-block;z-index:1;'})
    this.divTitle = tit
    div.appendChild(tit)
    this.divPath = DCreate('DIV', {class:'path', text: this.path})
    div.appendChild(this.divPath)
    const dates = DCreate('DIV', {class: 'dates'})
    div.appendChild(dates)
    const crea  = DCreate('SPAN', {class: 'date', text: getMsg('created-at:') + this.createdAt})
    dates.appendChild(crea)
    const upda  = DCreate('SPAN', {class: 'date', text: getMsg('modify-at:') + this.updatedAt})
    dates.appendChild(upda)
    const work = DCreate('DIV', {class: 'worktime', text: getMsg('work-duration:') + this.workTime})
    div.appendChild(work)

    this.startupField = DCreate('FIELDSET', {id: `${divId}-startup-field`, class:'services'})

    /**
     * Fieldset des SERVICES AU DÉMARRAGE
     * 
     * S'il n'y en a pas, on fait l'affichage normal. S'il y en a,
     * on les met dans un div qui sera masqué et l'on mettra un gros
     * bouton "Démarrer" qui lancera tous les services. Quand on laissera
     * la souris sur le bouton, le div contenant tous les services 
     * apparaitra, permettant d'en choisir un.
     */
    const legendstartup = DCreate('LEGEND', {text:getMsg('startup-services')})
    this.startupField.appendChild(legendstartup)
    const startupServices = this.services.startup ?? []
    const hasStartup = startupServices.length > 0
    if ( hasStartup ) {
      this.buildStartupContainer()
      // Avec des services au démarrage
      startupServices.forEach((service) => {
        this.divSServices.appendChild(this.getServiceCard(service))
      })
    }
    div.appendChild(this.startupField)

    this.othersField = DCreate('FIELDSET', {id: `${divId}-others-field`, class:'services others-services'})
    const legendautre = DCreate('LEGEND', {text: getMsg('others-services')})
    this.othersField.appendChild(legendautre)
    ;(this.services.others ?? []).forEach((service) => {
      this.othersField.appendChild(this.getServiceCard(service))
    })
    div.appendChild(this.othersField)

    const container = this.constructor[this.collapsed?'standbyContainer':'container']
    container.insertBefore(div, oldParent === container ? oldNext : null)
    this.observe()
  }

  // Détacché pour pouvoir être actualisé
  setBackground(div, background){
    const imgId       = `${this.divId}-bgimg`
    const imgDomFond  = DGet(`#${imgId}`)
    div = div ?? this.obj
    // console.log("background, DIV, imgDomFond", {background:background, div:div, imgFond:imgDomFond})
    if (background == 'none')  {
      div.style.background = ''
      imgDomFond && imgDomFond.remove()
      return 
    } else if (background[0] == '#' || background.startsWith('rgb')) {
      // Appliqué ci-dessous
    } else {
      // Puisqu'il n'y a pas de paramètre opacity pour l'image de fond,
      // on utile un détour : on affiche vraiment une image
      const imgFond     = DCreate('IMG', {id: imgId, src: this.background, style:'opacity:0.5;position:absolute;top:0;left:0;width:100%;height:100%;z-index:-1;'})
      if ( imgDomFond ) {
        // Update
        imgDomFond.replaceWith(imgFond)
      } else {
        // Création
        div.appendChild(imgFond)
      }
      background = ''
    }
    div.style.background = background

  }


  observe(){

    // Pour pouvoir modifier le titre
    listen(this.divTitle, 'click', this.modifyTitle.bind(this))
    this.obj.addEventListener('mousedown', this.onMouseDown.bind(this))

    // Pour pouvoir voir les tâches du projet
    listen(this.todoistCont, 'click', this.onClickTodoist.bind(this))
    listen(this.todoBadge, 'click', this.onClickTodoBadge.bind(this))

    // Pour mettre le projet en standby (ou le sortir)
    listen(this.standbyBtn, 'mousedown', this.standbyize.bind(this))
    listen(this.standbyBtn, 'mouseup', this.standbyize.bind(this))
    
    let dragged = null

    this.startupField.addEventListener("dragover", e => {this.dropTargetType = 'startup'; e.preventDefault()})
    this.startupField.addEventListener("drop", e => {
        e.preventDefault();
        // dataTransfer "id" vide : glissé de réordonnement/déplacement
        // (service déjà attaché, cf. Service.js#observeServiceCard), pas un
        // ajout depuis le panneau — déjà géré par dragover/dragend, rien à
        // faire ici.
        const id = e.dataTransfer.getData("id")
        if (!id) return
        const service = Service.get(id)
        // console.log("Drop sur la zone startup", service)
        this.addStartupService(service)
      })

    this.othersField.addEventListener("dragover", e => {this.dropTargetType = 'others'; e.preventDefault()})
    this.othersField.addEventListener("drop", e => {
          e.preventDefault();
          const id = e.dataTransfer.getData("id")
          if (!id) return
          const service = Service.get(id)
          // console.log("Drop sur la zone autres services", service)
          this.addOtherService(service)
      })
  }

  /**
   * DÉPLACER UN SERVICE DÉJÀ ATTACHÉ VERS L'AUTRE LISTE (startup <-> others)
   * -------------------------------------------------------------------------
   * Appelée au dragend d'un glisser-déposer inter-liste (Service.js#observeServiceCard) :
   * contrairement à preAddService/addService, ne repasse pas par la
   * définition des paramètres — le service garde ses réglages déjà faits,
   * seule sa liste change.
   */
  moveServiceType(service, newType){
    const oldType = service.type
    if (oldType === newType) return
    this.services[oldType] = this.services[oldType].filter(s => s.uuid != service.uuid)
    service.type = newType
    this.services[newType].push(service)
    if (newType === 'startup') {
      this.buildStartupContainer()
      this.divSServices.appendChild(service.projectCard)
    } else {
      this.othersField.appendChild(service.projectCard)
    }
    if (oldType === 'startup' && this.services.startup.length === 0 && this.startupContainer) {
      this.startupContainer.remove()
      this.startupContainer = null
      this.divSServices = null
      this.btnStartup = null
    }
    this.save()
  }

  onMouseDown(ev){
    if (this.collapsed) return stopEvent(ev)
    if (!ev.target.closest(".service")) {
      this.constructor.onSelect(this)
      return stopEvent(ev)
    } else {
      return true
    }
  }

  /**
   * TODOIST
   */

  // return 'none', '', 'full', 'empty'
  todoistBadgeByTasks(){
    if (this.todoist_id) {
      return ''
    } else {
      return '-none'
    }
  }

  // Quand on clique sur le badge ou l'image todoist
  onClickTodoist(ev, tasks){
    if (ev && this.collapsed) return stopEvent(ev)
    ev && stopEvent(ev)
    if (tasks) {
      if (tasks.error){ raise(tasks.error) } 
      else {
        this.tasks = tasks
        new TasksDialog({
            title: getMsg('todoist-tasks')
          , q: getMsg('todoist-message-today-project-task', [this.title])
          , tasks: tasks
          , onCheck: this.onCheckTaskTodoist.bind(this)
          , onValidate: this.onValidateTodoist.bind(this)
          }).show()
      }      
    } else {
      Todoist.todayTasksFor(this, this.onClickTodoist.bind(this, null))
    }
  }

  // Fonction appelée quand on clique une tâche Todoist
  onCheckTaskTodoist(task, ev){
    // ev && stopEvent(ev)
    // console.log("TÂCHE À marquer achevée ", task)
    // console.log("ev", ev)
    task.checked = ev.target.checked
    return true
  }

  /**
   * Fonction appelée quand on fait ok pour valider la liste des 
   * tâches marquées achevées et les nouvelles tâches.
   * 
   * +newTasks+ est à entendre comme "tâches modifiées ou ajoutées"
   */
  onValidateTodoist(newTasks){
    // On passe par ici pour valider les tâches achevées et la
    // demande de création des nouvelles tâches
    var operations = []

    // -- Tâches marquées achevées --
    this.tasks.forEach(task => {
      if (task.checked) {
        operations.push(getMsg('mark-task-checked', task.content))
      }
    })

    if (operations.length == 0 && newTasks.length == 0){
      // Rien à confirmer
      return true
    } else if (operations.length == 0) {
      operations.push('<div class="italic">'+getMsg('todoist-no-task-done')+'</div><hr />')
    }
    if (newTasks) {
      // On ajoute les nouvelles tâches ou les tâches modifiées
      operations.push('<hr>')
      newTasks.forEach(newTask => {
        const msgId = newTask.ID ? 'todoist-text-mod-task' : 'todoist-text-new-task'
        operations.push('<div>' + getMsg( msgId, [newTask.content]) + '</div>')
      })
    } else {
      operations.push('<div class="italic">'+getMsg('todoist-no-new-task')+'</div>')
    }
    operations = "\n\n" + operations.join("\n") + "\n\n"
    new ConfirmDialog({
        title: getMsg('confirm-tasks-checks')
      , width: '800px'
      , q: getMsg('ask-for-confirm-tasks-checks', [this.title, operations])
      , ouiBtn: {name: getMsg('Confirm'), onclick: this.onMarkAndCreateTodoistTask.bind(this, newTasks)} 
      , nonBtn: {name: getMsg('Cancel')}
    }).show()
  }

  /**
   * C'est ici qu'on traite les tâches :
   *  - nouvelles
   *  - modifiées
   *  - marquées achevées
   */
  onMarkAndCreateTodoistTask(tasks){
    const done_ids  = this.tasks.filter(t => t.checked).map(t => t.id)
    const mod_tasks = tasks.filter(t => t.ID)
    const new_tasks = tasks.filter(t => (undefined == t.ID))
    // console.log("Liste des tâches à traiter", {done_ids, mod_tasks, new_tasks})
    Todoist.update_tasks(this, done_ids, new_tasks, mod_tasks, this.updateTasksAfterMarkAndCreate.bind(this))
  }

  /**
   * Retour de l'enregistrement des nouvelles tâches, des tâches
   * modifiées et des tâches achevées.
   *
   * La fonction actualise la liste des tâches et le badge todoist
   * pour refléter les changements.
   *
   * @param retour Données remontées par le backend
   */
  updateTasksAfterMarkAndCreate(retour){
    console.log("-> updateTasksAfterMarkAndCreate", retour)
    const data = retour.data
    if (data.errors.length) {
      new ErrorsDialog({
          title: getMsg('todoist-errors-update-tasks')
        , errors: data.errors
      }).show()
    } else {
      this.tasks = data.today_tasks
      Reminder.destroy('task') // supprime tous les reminders de tâche
      this.setNombreTachesInBadge(this.tasks.length)
      if (this.tasks.length) {
        this.reactiveIfTask(this.tasks)
      }
      message(true, getMsg('todoist-message-actualisation', [data.new_count, data.done_count, data.mod_count]))
    }
  }

  isTaskDueTodayOrBefore(task){
    if (!(task.due && task.due.date)) return false
    const today = new Date().toISOString().slice(0, 10)
    return task.due.date.slice(0, 10) <= today
  }

  // Au démarrage, cette fonction est appelée seulement sur les 
  // projets ayant un todoist_id pour charger les tâches courantes 
  // et afficher leur nombre dans un badge.
  getTachesAndSetBadges(callback){
    Todoist.todayTaskForNotInter(this, callback, 'not-interractif')
  }
  // Régler le badge en fonction du nombre de tâches (chargement)
  setTodoistBadge(tasks){
    // console.log("[Project.setTodoistBadge] Liste des tâches remontées", tasks)
    this.tasks = tasks
    const nombre = this.tasks.length
    if (nombre){
      this.reactiveIfTask(this.tasks)
    }
    this.setNombreTachesInBadge(nombre)
  }
  // Pastille todo : issues GitHub ouvertes de label "todo"
  getTodosAndSetBadge(callback){
    server.send({action: 'count-todos', path: this.path}, (retour) => {
      this.setTodoBadge(retour)
      'function' == typeof callback && callback()
    })
  }
  setTodoBadge(retour){
    this.todos = retour?.data?.issues ?? []
    const nombre = retour?.data?.github ?? 0
    this.todoBadge.textContent = nombre
    this.todoBadge.title = getMsg('todo-badge-title', [nombre])
    this.todoBadge.classList[nombre ? 'remove' : 'add']('hidden')
  }
  // Clic : liste à cocher sous la pastille. Cmd+clic : issues sur GitHub.
  onClickTodoBadge(ev){
    stopEvent(ev)
    if (ev.metaKey) {
      server.send({action: 'open-todo-issues', path: this.path}, null)
      return this.watchTodos()
    }
    this.todoPopup ? this.closeTodoPopup() : this.openTodoPopup()
  }
  openTodoPopup(){
    const pop = DCreate('DIV', {class: 'todo-popup'})
    ;(this.todos || []).forEach(issue => {
      const li = DCreate('DIV', {class: 'task-li'})
      const cbId = `todo-${this.id}-${issue.number}`
      const cb = DCreate('INPUT', {id: cbId, type: 'checkbox'})
      listen(cb, 'change', this.onCheckTodo.bind(this, issue, cb, li))
      li.appendChild(cb)
      li.appendChild(DCreate('LABEL', {for: cbId, text: escapeHTML(issue.title)}))
      pop.appendChild(li)
    })
    const rect = this.todoBadge.getBoundingClientRect()
    pop.style.left = `${rect.left}px`
    pop.style.top  = `${rect.bottom + 4}px`
    document.body.appendChild(pop)
    this.todoPopup = pop
    this.todoPopupOutside = (ev) => {
      if (!pop.contains(ev.target) && ev.target !== this.todoBadge) this.closeTodoPopup()
    }
    this.todoPopupEscape = (ev) => {
      if (ev.key != 'Escape') return
      stopEvent(ev)
      this.closeTodoPopup()
    }
    document.addEventListener('mousedown', this.todoPopupOutside, true)
    document.addEventListener('keydown', this.todoPopupEscape, true)
  }
  closeTodoPopup(){
    document.removeEventListener('mousedown', this.todoPopupOutside, true)
    document.removeEventListener('keydown', this.todoPopupEscape, true)
    this.todoPopup.remove()
    this.todoPopup = null
    this.getTodosAndSetBadge()
  }
  onCheckTodo(issue, cb, li){
    const done = cb.checked
    li.classList.toggle('done', done)
    server.send({action: 'toggle-todo-issue', path: this.path, number: issue.number, done: done}, (retour) => {
      if (retour.ok) return
      cb.checked = !done
      li.classList.toggle('done', !done)
    })
  }
  static TODO_WATCH_DURATION = 60 * 60 * 1000
  watchTodos(){
    this.todoWatchEnd = Date.now() + Project.TODO_WATCH_DURATION
    if (this.todoWatchOnFocus) return
    this.todoWatchOnFocus = () => {
      if (Date.now() > this.todoWatchEnd) {
        window.removeEventListener('focus', this.todoWatchOnFocus)
        this.todoWatchOnFocus = null
      } else {
        this.getTodosAndSetBadge()
      }
    }
    listen(window, 'focus', this.todoWatchOnFocus)
  }

  setNombreTachesInBadge(nombre){
    this.tasksBadge.textContent = nombre
    this.tasksBadge.classList[nombre?'remove':'add']('hidden')
  }

  /**
   * Fonction de test qui dans le cas de tâche aujourd'hui, réactive
   * un projet en standby.
   * Mais attention, il ne faut le faire que si la tâche ne comporte
   * pas d'heure ou que l'heure est dépassé.
   * 
   * Si la tâche a une heure dans le future, elle est programmée.
   */
  reactiveIfTask(tasks){
    var time
    // console.info("tasks du jour", tasks)
    if (tasks.length) {
      tasks.forEach(task => {
        task.avecHeure = DateUtils.hasHour(task.due.date)
        if (task.avecHeure) {
          // console.log("La task a une heure prévue", task)
          // On prend la date qui correspond à l'heure
          if (time = DateUtils.parseAsIso8601(task.due.date)) {
            // Time trouvé directement
          } else {
            time = DateUtils.todayWithTime(DateUtils.extractHourFrom(task.due.date))
          }
          // On enregistre un register qui affichera le début de la tâche à l'heure
          // voulu + réactivera le projet s'il est en standby
          const dataReminder = {
              message:  getMsg('task-due-to-start', [task.content])
            , time:     time
            , task:     task
            , project:  this
          }
          // Si le projet est en standby, on le réactivera
          if (this.collapsed) Object.assign(dataReminder, {onDue: this.reactive.bind(this)})
          // On enregistre le rappel
          Reminder.register(dataReminder)
        } else {
          // console.log("La task N'a PAS d'heure", task)
          // Si le projet est en standby, il faut le réactiver
          this.collapsed && this.reactive()
        }
      })
    }
  }

  remove(){
    server.send({action: 'remove-project', projectId: this.id}, this.afterRemove.bind(this))
  }
  // Archivage du projet
  archive(){
    server.send({action: 'archive-project', projectId: this.id}, this.afterRemove.bind(this))

  }
  afterRemove(retour){
    this.obj.remove()
    if (this.id == this.constructor.current.id) this.constructor.deselect(this)
    App.setData('projects-in', retour.data.newProjectsIn)
    App.setData('projects-out', retour.data.newProjectsOut)
  }
}