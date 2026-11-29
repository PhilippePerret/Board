/**
 * Ce fichier déinit les données de tous les services
 * C'est-à-dire : 
 * 
 *  CUSTOM_SERVICES_DATA
 *    Services de projet personnalisés, à définir pour chaque projet.
 * 
 *  COMMON_SERVICES_DATA
 *    Services commun à tous les projets (par exemple l'ouverture du dossier
 *    du projet)
 * 
 * Quand on crée un nouveau projet :
 * 
 *  id    Doit correspondre au nom du script dans backend/scripts. Si
 *        l'extension doit être autre chose que .scpt, il faut indiquer
 *        la bonne extension dans :scType.
 *        Si l'on veut utiliser un script tout à fait différent, il faut
 *        l'indiquer dans :script (p.e. 'script: OpenAFile.rb')
 * 
 *  params
 *    Définissent les paramètres du service. 
 *    ON N'UTILISE JAMAIS LE PARAMÈTRE persist:false que ce gros con
 *    de Claude avait décidé unilatéralement d'imposer aux paramètres
 *    pour indiquer qu'ils étaient à redéfinir à chaque fois. Ces 
 *    paramètres-là sont à définir dans dynParams et nulle par 
 *    ailleurs.
 *    Propriété spéciales/rares :
 *    --------------------------
 *    :if [Function] 
 *        Définit si le paramètre doit être défini ou non. Si la 
 *        fonction retourne true, le paramètre est défini normalement
 *        Sinon, il n'est pas défini et il prend la valeur null.
 *        La fonction reçoit en argument tous les "definers" courant,
 *        c'est-à-dire, dans l'ordre de la définition des paramètres,
 *        leurs propriétés et notamment la propriété :value qui 
 *        définit la valeur. Donc, par exemple, si la condition dé-
 *        pend du deuxième paramètre défini, on teste : 
 *          definers[1].value
 *    :validIf [Function]
 *        Permet de tester la valeur du paramètre avant de poursuivre
 *        et demande de la corriger le cas échéant.
 *        C'est une fonction qui reçoit trois paramètres : la valeur,
 *        le dictionnaire des valeurs définies et le callback à appe-
 *        ler en fin de processus. Cf. ci-dessous.
 * 
 *  dynParams
 *    Alors que les +params+ sont enregistrés une fois pour toutes
 *    pour le projet donné, les +dynParams (pour "paramètres dyna-
 *    miques") sont demandés chaque fois. C'est par exemple les 
 *    fichiers à commiter et le message pour le commit
 *    Propriétés spéciales/rares :
 *    :if [Function] Cf. params
 *    :fixable [Boolean]
 *        Si true, le paramètre est demandé UNE FOIS quand le service
 *        est ajouté à un projet (ou redéfini par cmd+clic), mémorisé
 *        pour ce bouton, et plus jamais redemandé au clic sur le bouton
 *        du projet. Depuis le panneau des services, il reste demandé à
 *        chaque fois.
 *
 *  onError
 *    Pour définir ce qui doit se passer en cas d'erreur. C'est une 
 *    fonction à interpréter.
 *    Souvent, elle doit utiliser un ErrorsDialog pour afficher la
 *    liste des erreurs survenues.
 * 
 *  afterDefinedParams
 *    Appelée après la définition des paramètres par exemple pour les
 *    modifier.
 *    La fonction doit obligatoirement retourner la nouvelle liste 
 *    des paramètres qui remplacera la liste fournie.
 *    Se souvenir que toutes les valeurs se trouvent dans un array.
 *    Mais chaque fonction reçoit maintenant en argument un dict de
 *    toutes les valeurs.
 *  
 *  bypassExec
 *    Fonction à exécuter avant d'exécuter le service (par exemple un
 *    message d'alerte.)
 *    La fonction reçoit le callback qu'elle doit rappeler pour
 *    poursuivre.
 * 
 *  beforeExec          (dict) chaque param <id param>: <valeur param>
 *    Peut traiter les paramètres avant l'exécution, pour mettre la 
 *    valeur sous une toute autre forme. 
 *    Voir par exemple l'utilisation pour create-git-issue
 *    Attention à la valeur renvoyée, suivant le script qui doit la 
 *    recevoir. Des erreurs sont facilement possibles.
 * 
 *  afterRunWithSuccess   (projet, retour, dictValues)
 *    Fonction appelée après avoir exécuté le service avec succès.
 *    dictValues est une table de toutes les valeurs avec en clé l'id
 *    du param/dynparam et en valeur, la valeur du paramètre.
 * 

*/

// Action qu'on peut accomplir sur les Git issues
const ISSUE_ACTION_LIST = [['view', getMsg('View')], ['close', getMsg('gh-close')], ['comment', getMsg('gh-comment')], ['pin', getMsg('gh-pin')], ['unpin', getMsg('gh-unpin')], ['fixed-clipboard', getMsg('gh-fixed-clipboard')]]
const ISSUE_ACTION_WITHOUT_COMS = {'view': true, 'pin': true, 'unpin': true, 'fixed-clipboard': true}

const COUNTDOWN_PROPERTIES = {
    front: Clock.instance.toggle.bind(Clock.instance)
  , params: []
  , dynParams: [
        {id: 'session-duration' , type: 'integer', fixable: true, q: getMsg('work-session-duration'), default: 120}
      , {id: 'work-duration'    , type: 'integer', fixable: true, q: getMsg('work-section-duration'), useLastAsDefault: true}
    ]
}

const GITHUB_LABELS = [
  'todo', 'bug', 'test', 'improve', 'amélioration', 'documentation', 'docu', 'aide', 'help', 
  'feature', 'fonctionnalité', 'help wanted', 'erreur', 'error',
  'typo', 'correction'
] //.map(n => [n, n])

/*******************************************************************/
/**                     SERVICES COMMUNS                          **/
/*******************************************************************/
const COMMON_SERVICES_DATA = [
  {
      id: 'open-folder-project'
    , uid: 1
    , name: getMsg('open-folder-project')
    , group: getMsg('group-tools')
    , params: [
          {id: 'path',  type: 'project'} // propriété qu'on prend au projet courant
        , {id: 'window-bounds', q: getMsg('set-window-in-finder-and-ok'), type: 'finder-window'}
        , {id: 'sidebar', name: getMsg('sidebar-setting'), q: getMsg('what-size-for-sidebar'), default: 0, type: 'integer'}
      ]
    , afterDefinedParams: (params) => {
      const [pathGroup, boundsGroup, sidebarGroup] = params
      const newBoundsGroup = boundsGroup.slice(1)  // copie, sans le path dupliqué (1er élément du groupe finder-window)
      newBoundsGroup[4] = sidebarGroup[0]          // écrase sidebarWidth (index 4 après ce retrait) par la valeur configurée
      return [pathGroup, newBoundsGroup]
    }
    , successMessage: (retour, dict, projet) => getMsg('service-done-open-folder-project', [projet.title])
  },
  
  Object.assign({
      id: 'work-clock'
    , uid: 2
    , name: getMsg('start-clock')
    , group: getMsg('group-tools')
  }, COUNTDOWN_PROPERTIES),

  {
      id: 'search-project'
    , uid: 3
    , name: getMsg('search-project')
    , group: getMsg('group-tools')
    , scType: '.rb'
    , params: [
        {id: 'path', type: 'project'}
      , {id: 'excluded-folders', type: 'excluded-folders', default: 'documentation', q: getMsg('excluded-folders-q'), width: '1040px'}
      ]
    , dynParams: [
        {id: 'extensions', type: 'select', fixable: true, multi: true, q: getMsg('extensions-q'), values: ParamDefiner.projectExtensionsForSelect.bind(ParamDefiner)}
      , {id: 'search-text', type: 'string', fixable: true, q: getMsg('search-text-q'), width: '620px'
          , validIf: (v, dictParamsValues, callback) => callback(v && v.trim() ? null : getErr('prop-cant-be-empty', [getMsg('search-text-q')]))
        }
      ]
    , afterDefinedParams(params){
        params[2][0] = JSON.stringify(params[2][0])
        return params
      }
    , afterRunWithSuccess: (projet, retour, dictParamsValues) => {
        new SearchResultsDialog({
            results:    retour.data.results ?? []
          , searchText: dictParamsValues['search-text']
          , openAction: 'open-project-search-result'
        }).show()
      }
    , successMessage: false // les résultats s'affichent dans leur propre fenêtre
  },



  // Git issue bug
  {
      id: 'create-git-issue'
    , uid: 4
    , name: getMsg('gh-save-a-error')
    , group: 'Git'
    , script: 'ExecCommand.sh'
    , params: [
          {id: 'path', type: 'project'}
        ]
    , dynParams: [
          {id: 'issue_title', type: 'string', fixable: true, q: getMsg('error:'), width: '680px', title: getMsg('gh-save-a-error')}
        , {id: 'issue_body' , type: 'text'  , fixable: true, q: getMsg('error-precise-description:'), width: '680px', title: getMsg('gh-save-a-error')}
    ]
    // Label « bug », sinon « erreur » ou « error », sinon aucun label
    , beforeExec: (dict) => {
        const tb = `-t ${shellEscape(dict.issue_title)} -b ${shellEscape(dict.issue_body)}`
        const command = `
          cd ${shellEscape(dict.path)} &&
          labels=$(gh label list --limit 500 --json name --jq '.[].name');
          lab="";
          for l in bug erreur error; do
            lab=$(printf '%s\\n' "$labels" | grep -ix -m1 -- "$l");
            [ -n "$lab" ] && break;
          done;
          if [ -n "$lab" ]; then gh issue create -l "$lab" ${tb}; else gh issue create ${tb}; fi
        `
        return command.replace(/\n\s+/g, ' ').trim()
      }
    , successMessage: (retour) => getMsg('gh-issue-created', [(retour.message || '').match(/\/issues\/(\d+)/)?.[1] ?? '?'])
  },

  // Git create issue quelconque
  /**
   * TODO
   *  il faudrait avoir les étiquettes du projet en question. Pour ça, on pourrait
   *  jouer un script "invisible" qui les récupèrerait et les mettrait dans les
   *  données du projet (data github_labels)
   */
  {
      id: 'gh-issue-create'
    , uid: 5
    , name: getMsg('gh-issues-create')
    , aide: 'gh-issue-create'
    , group: 'Git'
    , script: 'ExecCommand.sh'
    , params: [
      {id: 'path', type: 'project'}
    ]
    , dynParams: [
        {id: 'issue_label', type: 'select', fixable: true, q: getMsg('github-label'), values: ParamDefiner.projectIssueLabelsForSelect.bind(ParamDefiner)}
      , {id: 'issue_title', type: 'string', q: getMsg('Message:'), width: '680px'}
      , {id: 'issue_body' , type: 'text'  , q: getMsg('gh-description:'), width: '680px'}
    ]
    , afterDefinedParams: (params) => {
        Project.current.updateLabelList(params[1][0])
      return params
    }
    , beforeExec: (dict) => {
        return `cd ${shellEscape(dict.path)} && gh issue create -l ${shellEscape(dict.issue_label)} -t ${shellEscape(dict.issue_title)} -b ${shellEscape(dict.issue_body)}`
      }
    , successMessage: (retour) => getMsg('gh-issue-created', [(retour.message || '').match(/\/issues\/(\d+)/)?.[1] ?? '?'])
  },

  // Travail sur une liste d'issues
  {
      id: 'git-issue-list'
    , uid: 6
    , name: getMsg('git-issue-list')
    , aide: 'gh-issue-list'
    , group: 'Git'
    , script: 'ExecCommand.sh'
    , params: [
        {id: 'path', type: 'project'}
      ]
    , dynParams: [
          {id: 'issue_label', type: 'select', fixable: true, q: getMsg('github-label'), multi: true, values: ParamDefiner.projectIssueLabelsForSelect.bind(ParamDefiner), title: getMsg('git-issue-gestion')}
        , {id: 'issue_list', type: 'select', fixable: true, q: getMsg('action-on-checked-issues'), multi: true, abortIfEmpty: true, width: '1000px', values: ParamDefiner.issuesListOfTypeForSelect.bind(ParamDefiner), title: getMsg('git-issue-gestion')}
        , {id: 'gh_operation', type: 'select', fixable: true, q: getMsg('gh-operation'), title: getMsg('git-issue-gestion'), values: ISSUE_ACTION_LIST}
        , {id: 'gh_message', if: (dictParamsValues) => {
            return !ISSUE_ACTION_WITHOUT_COMS[dictParamsValues.gh_operation]
            }, type: 'string', q: getMsg('gh-message-operation'), width: '600px', title: getMsg('git-issue-gestion')}
      ]
    , afterDefinedParams: (params) => {
      Project.current.updateLabelList(params[1][0])
      return params
    }
    , afterRunWithSuccess(projet, retour, dictParamsValues){
        console.log("Après exécution avec succès / projet / retour / service, dictParamsValues", projet, retour, dictParamsValues)
        if (dictParamsValues.gh_operation == 'view') {
          // <= Opération particulière, pour voir les issues sélectionnées
          // => Il faut les afficher.
          Git.view(retour.message)
        }
      }
    , successMessage: (retour, dictParamsValues) => dictParamsValues.gh_operation == 'fixed-clipboard'
        ? getMsg('gh-fixed-clipboard-done')
        : undefined // pas de message de confirmation pour les autres opérations
    , beforeExec(dict){
        // 'fixed-clipboard' n'est pas une opération gh : rien à distance,
        // juste copier "Fixed #N" (une par issue sélectionnée, séparées
        // par un espace — destiné au title d'un commit, donc sans retour
        // chariot) dans le presse-papier local.
        if (dict.gh_operation == 'fixed-clipboard') {
          const text = dict.issue_list.map(n => `Fixed #${n}`).join(' ')
          return `printf '%s' ${shellEscape(text)} | pbcopy`
        }
        // En fonction de l'opération à exécuter, le message (gh_message)
        // sera utilisé différemment.
        //
        const option = (function(ope){
          switch(ope){
            case 'close': return 'comment'
            case 'lock':  return 'reason'
            // Ceux qui ne prennent pas de messages
            case 'pin': case 'unpin': case 'view': return null
            default:      return 'body'
          }
        })(dict.gh_operation)
        const issues  = dict.issue_list.join(' ')
        // On doit faire la commande
        var command
        if (dict.gh_operation == 'view') {
          command = `
            for n in ${issues}; do
              gh issue view "$n" --json number,title,body,author,labels,assignees,milestone,comments,state,url,createdAt,updatedAt;
            done;
          `
        } else if (option) {
          const message = shellEscape(dict.gh_message)
          command = `
            for n in ${issues}; do
              gh issue ${dict.gh_operation} "$n" --${option} ${message};
            done;
          `
        } else {
          command = `
            for n in ${issues}; do
              gh issue ${dict.gh_operation} "$n";
            done;
          `
        }
        command = `cd ${shellEscape(dict.path)} && ` + command.replace(/\n\s+/g, ' ').trim()
        // console.log("COMMANDE EN UNE LIGNE", command)
        return command
      }
  },


  {
    id: 'github-pr-cycle-init'
    , uid: 7
    , name: getMsg('github-pr-cycle-init')
    , aide: 'github-pull-request-cycle'
    , group: 'Git'
    , script: 'PR_Github_Cycle.rb'
    , params: [
        {id:'path', type:'project'}
      , {id: 'phase', type:'raw', value: 'init'}
    ]
    , dynParams: [
      {id: 'confirm_init'
        , title:  getMsg('github-pr-cycle-confirming-init')
        , q:      getMsg('github-pr-cycle-confirm-init')
        , type:   'confirm'
      }
      , {id: 'branche-name', q: getMsg('github-pr-cycle-branch-name'), type: 'string', validIf: (v, dictParamsValues, callback) => callback(v.match(/^[a-z0-9_-]+$/) ? null : getErr('invalid-value', [v]))}
    ]
    // confirm_init n'est qu'une porte d'entrée (annule tout le service si
    // refusé, cf. Prompter#promptConfirm) : sa valeur ne doit JAMAIS être
    // envoyée au script backend, qui attend [path, phase, branche] en
    // positions fixes — sans ce filtre, un "oui" (true) se retrouverait
    // en 3e position à la place du nom de branche.
    , beforeExec(dict){
        return [dict.path, dict.phase, dict['branche-name']]
      }
    , afterRunWithSuccess(projet, retour, dictValue) {
        // On enregistre le branche courante.
        projet.set('git_pr_cycle_branche', dictValue['branche-name'], true)
      }
    , successMessage: (retour, dict, projet) => getMsg('service-done-pr-cycle-init', [projet.title, dict['branche-name']])
  },

  {
    id: 'github-pr-cycle-commit'
    , uid: 8
    , name: getMsg('github-pr-cycle-commit')
    , aide: 'github-pull-request-cycle'
    , group: 'Git'
    , script: 'PR_Github_Cycle.rb'
    , params: [
        {id:'path', type:'project'}
      , {id: 'phase', type:'raw', value: 'commit'}
      , { id: 'git_pr_cycle_branche', type:'project'
          , if_undefined: {type: 'cancel', title: 'github-pr-cycle-commit', q: getErr('git-commit-init-required')}}
    ]
    , dynParams: [
      {id: 'commit-title', q: getMsg('github-pr-cycle-commit-title'), type: 'string'}
      , {id: 'commit-body', q: getMsg('github-pr-cycle-commit-body'), type: 'string'}
    ]
    , onError: (error) => {
        // On passe ici quand une erreur s'est produite au commit. 
        // Cette erreur peut avoir de nombreuses causes : 
        // 1- des erreurs de syntaxe ont été trouvé dans les fichiers
        //    à commiter. Fonction première de ces erreurs.
        // 2- un erreur au commit lui-même 
        // 3- une erreur de commande inexistante 
        // 4- une autre erreur
        const msg = []
        if (Array.isArray(error) && error.length == 2) { 
          msg.push(getErr(...error))
        } else if (error.syntax && error.conflict) {
          // conflict:  [ {path: string, error: errId }]
          // syntax:    [ {path: string, error: errId | [errId, vals]} ]
          msg.push(getMsg('git-title-conflict-errors-section'))
          error.conflict.forEach(conf => {
            msg.push(`<div>${conf.path} : ${getErr(conf.error)}</div>`)
          })
          msg.push(getMsg('git-title-syntax-errors-section'))
          error.syntax.forEach(synt => {
            if ('string' == typeof synt.error) {
              msg.push(`<div>${synt.path} : ${getErr(synt.error)}</div>`)
            } else {
              msg.push(`<div>${synt.path} : ${getErr(...synt.error)}</div>`)
            }
          })
        }
        // Affichage du message d'erreur
        const divError = DCreate('DIV', {class:'error'})
        divError.innerHTML = msg.join('')
        const dataDial = {
          title: 'git-commit-title-erros'
          , message: ""
          , content: divError
          , nonBtn: null
        }
        new ErrorsDialog(dataDial).show()
    }
    , successMessage: (retour, dict, projet) => getMsg('service-done-pr-cycle-commit', [projet.title, dict.git_pr_cycle_branche])
  },

  {
    id: 'github-pr-cycle-submit'
    , uid: 9
    , name: getMsg('github-pr-cycle-submit')
    , aide: 'github-pull-request-cycle'
    , group: 'Git'
    , script: 'PR_Github_Cycle.rb'
    , params: [
        {id:'path', type:'project'}
      , {id: 'phase', type:'raw', value: 'submit'}
      , { id: 'git_pr_cycle_branche', type:'project'
          , if_undefined: {type: 'cancel', title: 'github-pr-cycle-commit', q: getErr('git-commit-init-required')}}
    ]
    , dynParams: [
      {id: 'confirm_submit'
        , title:  getMsg('github-pr-cycle-confirming-submit')
        , q:      getMsg('github-pr-cycle-confirm-submit')
        , type:   'confirm'
      }
    ]
    , afterRunWithSuccess(dictValues, retour){
        console.log("Retour après github-pr-cycle-submit", retour, dictValues)
        message(true, getMsg('github-pr-cycle-submission-ok'))
      }

    , successMessage: false // message déjà affiché par afterRunWithSuccess
  },



  // Labels (à mettre dans tools)
  {
      id: 'git-install-labels'
    , uid: 10
    , name: getMsg('git-installing-labels')
    , group: 'Git'
    , script: 'GitOpes.rb'
    , params: [
          {id: 'git_ope', type: 'raw', value: 'update_labels'}
        , {id: 'path', type: 'project'}
      ]
    , dynParams: [
        {id: 'labels_list', type: 'select', multi: true, values: GITHUB_LABELS}
      ]
    , afterDefinedParams(params){
        params[2][0] = params[2][0].join(',')
        return params
      }
    , successMessage: (retour, dict, projet) => getMsg('service-done-git-install-labels', [projet.title])
  },

  // Ouvrir le repos Github dans le navigateur
  {
      id: 'git-join-github'
    , uid: 11
    , name: getMsg('git-join-github')
    , group: 'Git'
    , script: 'ExecCommand.sh'
    , params: [
        {id: 'github_account', type: 'project', if_undefined: {type: 'string', q: getMsg('github-account')}}
      , {id: 'github_name', type: 'project', if_undefined: {type: 'string', q: getMsg('github-project-name')}}
      ]
    , beforeExec: (dict) => `open ${shellEscape('https://github.com/' + dict.github_account + '/' + dict.github_name)}`
    , successMessage: (retour, dict) => getMsg('service-done-git-join-github', [`${dict.github_account}/${dict.github_name}`])
  },

  // Git commit push
  {
      id: 'git-commit'
    , uid: 12
    , name: getMsg('git-committing')
    , group: 'Git'
    , script: 'GitOpes.rb'
    , repeat: true
    , params: [
        {id: 'git_ope', type: 'raw', value: 'commit'}
      , {id: 'path', type: 'project'}
      ]
    , dynParams: [
        {id: 'files', title: getMsg('choosing-files-to',['commit']), ouiBtnIf:function(dialog){return dialog.values.length > 0}, type: 'select', select_class: 'monospace', q: getMsg('choose-files-to', getMsg('vb-commit')), width: '840px', multi: true, values: ParamDefiner.gitGetStatusFiles.bind(ParamDefiner)}
      , {id: 'message', type: 'string', fixable: true, width: '740px', title: getMsg('git-commit-message-title'), q: getMsg('git-message-commit')}
      ]
    , afterDefinedParams(params){
        // console.log("params de git-commit", params)
        params[2][0] = JSON.stringify(params[2][0])
        return params
      }
    , successMessage: (retour, dict, projet) => getMsg('service-done-git-commit', [projet.title])
  },

  {
      id: 'edit-documentation'
    , uid: 13
    , name: getMsg('editing-documentation') 
    , group: getMsg('group-documentation')
    , scType: '.rb'
    , params: [
        // Ancienne forme {id: 'docu-folder', absolute: true, q: 'Sélectionner le dossier de documentation dans le Finder', type: 'path'}
        // Nouvelle forme : on récupère la valeur dans le projet, mais si elle n'existe pas
        // on se sert de if_undefined pour la déterminer
          {id: 'docu-folder', type: 'project', if_undefined: {type: 'path', q: getMsg('select-docu-folder')}}
        , {id: 'documentation-editor', type: 'app'}
      ]
    , successMessage: () => undefined // pas de message de confirmation pour ce service
  },

  {
      id: 'search-documentation'
    , uid: 14
    , name: getMsg('search-documentation')
    , group: getMsg('group-documentation')
    , scType: '.rb'
    , params: [
        {id: 'docu-folder', type: 'project', if_undefined: {type: 'path', q: getMsg('select-docu-folder')}}
      ]
    , dynParams: [
        {id: 'search-type', type: 'dropdown', fixable: true, q: getMsg('search-type-q'), values: [
            ['any',    getMsg('search-type-any')]
          , ['target', getMsg('search-type-target')]
          , ['link',   getMsg('search-type-link')]
        ]}
      , {id: 'search-text', type: 'string', fixable: true, q: getMsg('search-text-q'), width: '620px'
          , validIf: (v, dictParamsValues, callback) => callback(v && v.trim() ? null : getErr('prop-cant-be-empty', [getMsg('search-text-q')]))
        }
      ]
    , afterRunWithSuccess: (projet, retour, dictParamsValues) => {
        new SearchResultsDialog({
            results:    retour.data.results ?? []
          , searchText: dictParamsValues['search-text']
        }).show()
      }
    , successMessage: false // les résultats s'affichent dans leur propre fenêtre
  },

  // Update de la documentation
  {
      id: 'update-documentation'
    , uid: 15
    , name: getMsg('update-documentation')
    , group: getMsg('group-documentation')
    , scType: '.rb'
    , onError: (errors) => {
        const data = {
          title: getErr('docu-error-on-update'), 
          errors: errors, 
          ouiBtn: {name: getMsg('Correct'), onclick: Service.runService.bind(Service, 'edit-documentation')}
        }
        new ErrorsDialog(data).show()
      }
    , params: [
        {id: 'docu-main-file-adoc', type: 'project', if_undefined: {type: 'cancel', title: getMsg('update-documentation'), q: getMsg('docu-none')}}
      ]
    , successMessage: (retour, dictParamsValues, projet) => retour.no_docu ? getMsg('docu-none') : getMsg('docu-updated', [projet.title])
  },

  // Ouverture de la documentation
  {
      id:   'open-a-file'
    , uid: 16
    , name: getMsg('open-documentation')
    , group: getMsg('group-documentation')
    , script: 'OpenOrUpdateInBrowser.scpt'
    , params: [
        {id: 'docu-main-file-html', type: 'project', if_undefined: {q: getMsg('select-doc-main-final-file'), type: 'path'}}
      , {id: 'default-browser', type: 'app'}
      ]
    , afterDefinedParams: (params) => {
        return [[`file://${params[0][0]}`], [params[1][0]]]
    }
    , successMessage: false
  },

  // Initialisation de la documentation
  {
      id:   'init-documentation'
    , uid: 17
    , name: getMsg('initing-documentation')
    , group: getMsg('group-documentation')
    , scType: '.rb'
    , params: [
        {id: 'docu-folder', type: 'project'
          , if_undefined: {type: 'path', q: getMsg('select-docu-folder-and-ok')}}
      ]
    , beforeExec(dict){
        return [ dict['docu-folder'] ]
      }
    , afterRunWithSuccess: (projet, retour, dictValues) => {
        const folder = dictValues['docu-folder']
        const mainEditFileName = `${folder.split('/').at(-1)}.adoc`
        const mainDispFileName = `${folder.split('/').at(-1)}.html`
        const mainEditFile = `${folder}/${mainEditFileName}`
        const mainDispFile = `${folder}/${mainDispFileName}`
        // On les enregistre pour le projet
        projet.set('docu-main-file-adoc', mainEditFile)
        projet.set('docu-main-file-html', mainDispFile, true)
      }
    , successMessage: (retour, dict, projet) => getMsg('service-done-init-documentation', [projet.title, dict['docu-folder']])
  },
  // Ouvrir un iTerm au dossier (pour jouer un code)
  {
      id: 'open-iterm-at-folder'
    , uid: 18
    , name: getMsg('iterm-at-folder')
    , group: 'Consoles'
    , params: [
        {id: 'path', type: 'project'}
      , {id: 'code', type: 'string', q: getMsg('code-to-run-at-launch'), noCorrection: true}
      ]
    , successMessage: (retour, dict) => getMsg('service-done-open-console', ['iTerm', dict.path])
  },
  // Ouvrir un Terminal au dossier (pour jouer un code)
  {
      id: 'open-terminal-at-folder'
    , uid: 19
    , name: getMsg('terminal-at-folder')
    , group: 'Consoles'
    , params: [
        {id: 'path', type: 'project'}
      , {id: 'code', type: 'string', q: getMsg('code-to-run-at-launch'), noCorrection: true}
      ]
    , successMessage: (retour, dict) => getMsg('service-done-open-console', ['Terminal', dict.path])
  },
  {
      id: 'open-in-vscode'
    , uid: 20
    , name: getMsg('open-in-vscode') 
    , group: 'Consoles'
    , scType: '.sh'
    , params: [
        {id: 'path', type: 'project'}
      ]
    , successMessage: (retour, dict) => getMsg('service-done-open-in-vscode', [dict.path])
  },

  {
      id: 'file-create'
    , uid: 21
    , name: getMsg('create-a-file')
    , group: 'Consoles'
    , scType: '.rb'
    , params: [
        {id: 'path', type: 'project'}
      ]
    , dynParams: [
          {id: 'file_path', type: 'string', q: getMsg('ask-path-to-file-in-folder'), width: '800px'
            , validIf: (relPath, dictParamsValues, callback) => {
                const fullPath = relPath.startsWith('/') ? relPath : `${dictParamsValues.path}/${relPath}`
                Validator.fileExists(fullPath, (exists) => callback(exists ? getErr('file-already-exists-at', [relPath]) : null))
              }
          }
        , {id: 'file_content', type: 'text', fixable: true, q: getMsg('ask-file-content'), width: '840px', height: 'max'}
      ]
    , successMessage: (retour, dict) => getMsg('service-done-file-create', [dict.file_path])
  },

  {
      id: 'edit-projet'
    , uid: 22
    , name: getMsg('editing-project-data') 
    , group: 'Prudence'
    , script: 'OpenAFile.rb'
    , params: [
        {id: 'card_path', type: 'project'}
      ]
    , afterDefinedParams: (params) => params[0]
    , bypassExec: (callback) => {
        new ConfirmDialog({
            title: getMsg('editing-project-data')
          , message: getMsg('alert-before-edit-projet') + "<br><br>" + getMsg('edit-projet-reload-hint', [svg('reload', 'btn')])
          , ouiBtn: {name: getMsg('OK'), onclick: callback}
          , nonBtn: {name: getMsg('Cancel')}
        }).show()
      }
    , afterRunWithSuccess: (projet) => {
        projet.dataEdited = true
        Project.affProjectButtons()
      }
    , successMessage: (retour, dict, projet) => getMsg('service-done-edit-projet', [projet.title])
  }
]

/*******************************************************************/
/**                     SERVICES PERSONNALISÉS                    **/
/*******************************************************************/
const CUSTOM_SERVICES_DATA = [
  {
      id: 'open-file'
    , uid: 23
    , name: getMsg('open-file…')
    , group: getMsg('opening')
    , scType: '.sh'
    , params: [
        {name: getMsg('file-to-open'), id: 'path', type: 'path', q: getMsg('select-file-in-finder-and-btn'), okName: getMsg('Choose'), required: true},
        {name: getMsg('app-to-use'), id: 'app', type: 'logiciel', required: true}
      ]
    , successMessage: (retour, dict) => getMsg('service-done-open-file', [(dict['path'] || '').split('/').at(-1)])
  },

  {
      id: 'open-finder-window'
    , uid: 24
    , name: getMsg('opening-window-in-finder')
    , group: getMsg('opening')
    /* tag::exemple-fix-param[] */
    , params: [
        {id: 'window', q: null, value: null, type: 'finder-window', required: true},
        {id: 'sidebar', q: getMsg('sidebar?') , value: null, default: false, type: 'boolean', required: false}
      ]
    /* end::exemple-fix-param[] */

    /* tag::exemple-param-order[] */
    , paramsOrder: ['path', 'x', 'y', 'width', 'height', 'sidebar-width', 'type-view', 'show-sidebar']
    /* end::exemple-param-order[] */
    , successMessage: (retour, dict) => getMsg('service-done-open-finder-window', [Array.isArray(dict.window) ? dict.window[0] : (dict.window?.path ?? '')])
  },

  {
      id: 'open-URL'
    , uid: 25
    , name: getMsg('Open-url…')
    , group: getMsg('opening')
    , script: 'OpenOrUpdateInBrowser.scpt'
    , params: [
      {id: 'url', q:getMsg('which-url-to-reach'), type: 'url', required: true}
    ]
    , successMessage: false
  },

  {
      id: 'file-versioning'
    , uid: 26
    , name: getMsg('versioning-file')
    , group: getMsg('lifecycle')
    , scType: '.rb'
    , params: [
        {id: 'path', value: null, type: 'path', required: true},
        {id: 'archive-folder', type: 'path-or-null', q: getMsg('select-archives-folder')}
    ]
    /* tag::exemple-dyn-params[] */
    , dynParams: [
        {id: 'nature-version', fixable: true, q: getMsg('versionning-which-num'), value: null, type: 'select', values: [['patch', getMsg('versionning-patch')], ['minor', getMsg('versionning-minor')], ['major', getMsg('versionning-major')]]}
      ]
    /* end::exemple-dyn-params[] */
    , successMessage: (retour, dictParamsValues) => {
        const fileName = (dictParamsValues.path || '').split('/').at(-1)
        const msgId = retour.data?.archived ? 'versioning-done-archived' : 'versioning-done'
        return getMsg(msgId, [fileName, retour.data?.version ?? '?', retour.data?.new_name ?? '?'])
      }
  },

  // Minuteur pour un projet
  Object.assign({
      id: 'run-chronometre'
    , uid: 27
    , name: getMsg('countdown-timer')
    , group: getMsg('lifecycle')

  }, COUNTDOWN_PROPERTIES),

  {
      id: 'run-script-service'
    , uid: 28
    , name: getMsg('run-a-script-service') + aide('scripts-services')
    , group: getMsg('scripts')
    , front: ScriptService.run
    , params: [
        {id: 'script-service-path', q: getMsg('scserv-select-script-in-finder-and-ok'), type: 'path'}
      ]
  },

  {
      id: 'exec-bash-code'
    , uid: 29
    , name: getMsg('service-exec-bash-code')
    , group: getMsg('scripts')
    , script: 'ExecCommand.sh'
    , params: [
        {id: 'code', q: getMsg('ask-for-code-to-exec'), description: "(en bash/zsh)", type: 'string'}
      ]
    , successMessage: (retour) => Service.successWithOutput(getMsg('service-done-exec-bash-code'), retour)
  },

  {
      id: 'exec-js-code'
    , uid: 30
    , name: getMsg('service-exec-js-code')
    , group: getMsg('scripts')
    , front: Service.evalJavascript.bind(Service)
    , params: [
        {id: 'code', q: getMsg('ask-for-code-to-exec'), description: '(en javascript)', type: 'string'}
      ]
  },



  {
      id: 'run-script'
    , uid: 31
    , name: getMsg('run-a-script')
    , group: getMsg('scripts')
    , scType: '.rb'
    , params: [
        {id: 'path', value: null, type: 'path', required: true}
      ]
    , successMessage: (retour, dict) => Service.successWithOutput(getMsg('service-done-run-script', [(dict['path'] || '').split('/').at(-1)]), retour)
  },

 ]

 // Table de lookup par id (O(1)), pour Service#absData
 // dans ALL_SERVICES_DATA à l'exécution.
 const SERVICES_DATA_TABLE = {}

 function registerServiceData(s, stype) {
  SERVICES_DATA_TABLE[s.id] = Object.assign({stype: stype}, s)
 }

 CUSTOM_SERVICES_DATA.forEach(s => {registerServiceData(s, 'custom')})
 COMMON_SERVICES_DATA.forEach(s => {registerServiceData(s, 'common')})

 const ALL_SERVICES_DATA = [...CUSTOM_SERVICES_DATA, ...COMMON_SERVICES_DATA]