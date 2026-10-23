import{getApps as Ze,initializeApp as Xt}from"https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js";import{getAuth as Qt,getRedirectResult as Vt,onAuthStateChanged as Zt,createUserWithEmailAndPassword as ea,signInWithEmailAndPassword as ta,sendPasswordResetEmail as aa,signOut as ra}from"https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js";async function na(e,t,a){try{await t(e)}catch(o){a(o)}}function sa(e,t){return e?e.currentUser:t}const oa=String(window.__FANTASY_API_BASE__||"/api").replace(/\/+$/,"");let j=null,we=null,xe=!1,ct=null,dt=!1;const qe=new Set;let Be;const De=new Promise(e=>{Be=e});async function ia(){if(xe)return De;xe=!0;try{let e=window.__FIREBASE_WEB_CONFIG__||null;if(!e&&window.__FANTASY_API_BASE__){const a=await fetch(`${oa}/runtime-config`);a.ok&&(e=(await a.json()).firebaseConfig||null)}if(!e||!Object.values(e).every(Boolean))throw new Error("Firebase authentication is not configured.");const t=Ze().length?Ze()[0]:Xt(e);return j=Qt(t),await na(j,Vt,a=>{ct=a,console.error("Firebase redirect sign-in did not complete:",a)}),Zt(j,a=>{we=a,dt=!0,Be(a),qe.forEach(o=>o(a))}),De}catch(e){throw Be(null),e}}function la(e){return qe.add(e),dt&&e(we),()=>qe.delete(e)}function ca(){return ct}async function R(){return xe?sa(j,await De):null}async function da(){const e=await R();return e?e.getIdToken():null}async function ua(e,t,a=!1){if(!j)throw new Error("Firebase authentication is not initialized.");const o=e.trim();if(!o||!t)throw new Error("Enter your email and password.");if(a&&t.length<6)throw new Error("Use a password with at least 6 characters.");const r=await(a?ea(j,o,t):ta(j,o,t));return we=r.user,r}async function fa(e){if(!j)throw new Error("Firebase authentication is not initialized.");const t=e.trim();if(!t)throw new Error("Enter your email address first.");await aa(j,t)}async function pa(){if(!j)throw new Error("Firebase authentication is not initialized.");await ra(j),we=null}const et={"3-4-3":{GK:1,DEF:3,MID:4,FW:3},"3-5-2":{GK:1,DEF:3,MID:5,FW:2},"4-3-3":{GK:1,DEF:4,MID:3,FW:3},"4-4-2":{GK:1,DEF:4,MID:4,FW:2},"4-5-1":{GK:1,DEF:4,MID:5,FW:1},"5-2-3":{GK:1,DEF:5,MID:2,FW:3},"5-3-2":{GK:1,DEF:5,MID:3,FW:2},"5-4-1":{GK:1,DEF:5,MID:4,FW:1}},K={GK:2,DEF:5,MID:5,FW:3},Ie=200;function ut(e){return et[e]||et["3-4-3"]}function ma(e,t,a=[],o=Math.random){if(!Array.isArray(e)||!Array.isArray(t))return null;const r=new Set,u=new Set(a),l={GK:0,DEF:0,MID:0,FW:0},c=new Map;let f=0;for(const h of e){if(!h?.id||!h.team||r.has(h.id)||!(h.position in K)||!Number.isFinite(Number(h.price))||Number(h.price)<0)return null;r.add(h.id),l[h.position]+=1,c.set(h.team,(c.get(h.team)||0)+1),f+=Number(h.price)}if(e.length>15||f>Ie||Object.keys(K).some(h=>l[h]>K[h])||[...c.values()].some(h=>h>3))return null;const p=Object.keys(K).flatMap(h=>Array.from({length:K[h]-l[h]},()=>h)),m=t.filter(h=>h?.id&&h.team&&!r.has(h.id)&&(!h.draftedBy||u.has(h.id))&&h.position in K&&Number.isFinite(Number(h.price))&&Number(h.price)>=0),S=new Map(m.map(h=>[h.id,o()])),x=new Map;for(const h of Object.keys(K)){const P=m.filter($=>$.position===h);if(P.length<K[h]-l[h])return null;x.set(h,P)}function J(h,P,$,I){let C=0,F=0;const B=[...x.get(h)].sort((D,V)=>Number(D.price)-Number(V.price));for(const D of B)if(!($.has(D.id)||(I.get(D.team)||0)>=3)&&(C+=Number(D.price),++F===P))return C;return 1/0}for(const h of x.values())h.sort((P,$)=>Number(P.price)+S.get(P.id)*.35-(Number($.price)+S.get($.id)*.35));p.sort((h,P)=>x.get(h).length-x.get(P).length);function Y(h=null){const P=[],$=new Set(r);h&&!r.has(h)&&$.add(h);const I=new Map(c);function C(F,B){if(F===p.length)return!0;const D=new Map;for(let L=F;L<p.length;L+=1){const H=p[L];D.set(H,(D.get(H)||0)+1)}let V=0;for(const[L,H]of D)V+=J(L,H,$,I);if(B+V>Ie)return!1;const Se=p[F];for(const L of x.get(Se)){const H=Number(L.price);if($.has(L.id)||(I.get(L.team)||0)>=3||B+H>Ie)continue;if($.add(L.id),I.set(L.team,(I.get(L.team)||0)+1),P.push(L),C(F+1,B+H))return!0;P.pop(),$.delete(L.id);const ne=I.get(L.team)-1;ne?I.set(L.team,ne):I.delete(L.team)}return!1}return C(0,f)?[...e,...P]:null}for(const h of u){const P=Y(h);if(P)return P}const A=Y();return A&&u.size===A.length&&A.every(h=>u.has(h.id))?null:A}function ft(e,t,a=[]){const o=ut(t),r=new Map(e.map(f=>[f.id,f])),u=[],l={GK:0,DEF:0,MID:0,FW:0},c=new Set;for(const f of Array.isArray(a)?a:[]){const p=r.get(f);!p||c.has(f)||l[p.position]>=(o[p.position]||0)||(u.push(f),c.add(f),l[p.position]+=1)}for(const f of e)c.has(f.id)||l[f.position]>=(o[f.position]||0)||(u.push(f.id),c.add(f.id),l[f.position]+=1);return u}function ga(e,t,a,o){const r=e.find(c=>c.id===o);if(!r)return{startingIds:t,error:"Choose a player in your squad."};if(t.includes(o))return{startingIds:t.filter(c=>c!==o),error:null};const u=ut(a);return t.map(c=>e.find(f=>f.id===c)).filter(c=>c?.position===r.position).length>=(u[r.position]||0)?{startingIds:t,error:`All ${u[r.position]||0} ${r.position} starting slots are filled for ${a}. Bench a starter first.`}:{startingIds:[...t,o],error:null}}const Ee=[1e3,2e3,4e3,6e3,8e3,8e3],ha=new Set([502,503,504]);async function ya(e,{fetchImpl:t=globalThis.fetch,wait:a=o=>new Promise(r=>setTimeout(r,o))}={}){for(let o=0;;o++){try{const r=await t(e);if(!ha.has(r.status)||o===Ee.length)return r}catch(r){if(!(r instanceof TypeError)||o===Ee.length)throw r}await a(Ee[o])}}const ba=["firestorm.selectedIds","firestorm.startingIds","firestorm.game"];function tt(e,t=globalThis.localStorage){e.selectedIds=new Set,e.startingIds=[],e.game={formation:"3-4-3",captainId:null,freeTransfers:1,transferHits:0},e.gameweekPick=null,e.rosterLock=null,e.rosterLockSaving=!1,e.autoPicking=!1,e.autoPickUsed=!1,e.rosterActionError="",e.lineupSaving=!1,e.lineupSelectionError="",e.transferOutId=null;for(const a of ba)t.removeItem(a)}const at={"3-4-3":{GK:1,DEF:3,MID:4,FW:3},"3-5-2":{GK:1,DEF:3,MID:5,FW:2},"4-3-3":{GK:1,DEF:4,MID:3,FW:3},"4-4-2":{GK:1,DEF:4,MID:4,FW:2},"4-5-1":{GK:1,DEF:4,MID:5,FW:1},"5-2-3":{GK:1,DEF:5,MID:2,FW:3},"5-3-2":{GK:1,DEF:5,MID:3,FW:2},"5-4-1":{GK:1,DEF:5,MID:4,FW:1}};function va(e){return at[e]||at["3-4-3"]}function wa(e,t,a=[]){const o=va(t),r=new Map(e.map(f=>[f.id,f])),u=[],l={GK:0,DEF:0,MID:0,FW:0},c=new Set;for(const f of Array.isArray(a)?a:[]){const p=r.get(f);!p||c.has(f)||l[p.position]>=(o[p.position]||0)||(u.push(f),c.add(f),l[p.position]+=1)}for(const f of e)c.has(f.id)||l[f.position]>=(o[f.position]||0)||(u.push(f.id),c.add(f.id),l[f.position]+=1);return u}const Sa=new Set(["3-4-3","3-5-2","4-3-3","4-4-2","4-5-1","5-2-3","5-3-2","5-4-1"]),$a={formation:"3-4-3",captainId:null,freeTransfers:1,transferHits:0};function pt(e={}){return{formation:Sa.has(e.formation)?e.formation:"3-4-3",captainId:e.captainId?String(e.captainId):null,freeTransfers:ka(Number(e.freeTransfers??1),0,5),transferHits:Math.max(0,Number(e.transferHits??0))}}function mt(e=new Date){const t=e.getMonth()>=7?e.getFullYear():e.getFullYear()-1;return`${t}/${String(t+1).slice(-2)}`}function _a(e,t,a){if(!e||!Array.isArray(e.playerIds))return null;const o=new Set(t.map(S=>S.id)),r=[...new Set(e.playerIds.map(String).filter(S=>o.has(S)))],u=new Set(r),l=t.filter(S=>u.has(S.id)),c=pt(e.game&&typeof e.game=="object"?e.game:$a),f=e.rosterLock?.confirmedAt&&r.length===15?{seasonKey:String(e.rosterLock.seasonKey||mt()),confirmedAt:String(e.rosterLock.confirmedAt),playerIds:r,localOnly:!0}:null,p=e.gameweekPick&&typeof e.gameweekPick=="object"?e.gameweekPick:null,m=wa(l,c.formation,p?.startingPlayerIds||e.startingPlayerIds);return m.includes(c.captainId)||(c.captainId=null),{players:t.map(S=>u.has(S.id)?{...S,draftedBy:a,status:"drafted"}:S),selectedIds:u,startingIds:m,game:c,rosterLock:f,gameweekPick:p,autoPickUsed:!!e.autoPickUsed}}function ka(e,t,a){return Math.min(a,Math.max(t,e))}const gt=String(window.__FANTASY_API_BASE__||"/api").replace(/\/+$/,""),rt={GK:1,DEF:2,MID:3,FW:4},Ia={GK:2,DEF:5,MID:5,FW:3},k={guestId:"firestorm.guestId",selectedIds:"firestorm.selectedIds",startingIds:"firestorm.startingIds",chat:"firestorm.chat",arcade:"firestorm.arcade",account:"firestorm.account",wallet:"firestorm.wallet",session:"firestorm.session",game:"firestorm.game",activePlayer:"firestorm.activePlayer",forumRoom:"firestorm.forumRoom",filter:"firestorm.filter",query:"firestorm.query",guestSquad:"firestorm.guestSquad.v1"},Pe={score:0,streak:0,round:1,answers:{}},O={displayName:"New manager",bio:"",payoutAddress:"",payoutNetwork:"",trustScore:28,xp:0,level:1,accountLock:"account-bound",createdAt:new Date().toISOString(),lastActiveAt:new Date().toISOString()},ae={coins:0,fundedCoins:0,availableYieldUnits:0,pendingYieldUnits:0,claimedYieldUnits:0,skipMode:!0},Ea={formation:"3-4-3",captainId:null,freeTransfers:1,transferHits:0},Ae=200,Me=[{id:"ovr",prompt:"Which trait moves OVR fastest in Firestorm?",choices:[{id:"form",label:"Recent form",correct:!0,points:12},{id:"budget",label:"Budget only",correct:!1,points:0},{id:"badge",label:"Club badge",correct:!1,points:0}]},{id:"radar",prompt:"Which node expands the growth radar most directly?",choices:[{id:"progression",label:"Progression",correct:!0,points:12},{id:"chat",label:"Forum chatter",correct:!1,points:0},{id:"noise",label:"Random noise",correct:!1,points:0}]},{id:"draft",prompt:"What happens when the squad is full?",choices:[{id:"lock",label:"The board locks at 11",correct:!0,points:12},{id:"reset",label:"Everything resets",correct:!1,points:0},{id:"ignore",label:"Nothing changes",correct:!1,points:0}]}];function Pa(){const e={players:[],selectedIds:new Set,startingIds:[],activePlayerId:localStorage.getItem(k.activePlayer)||null,guestId:Ha(),loading:!1,error:null,filter:localStorage.getItem(k.filter)||"all",query:localStorage.getItem(k.query)||"",chat:qa(Z(k.chat,[])),forumRoom:Re(localStorage.getItem(k.forumRoom)||"banter-ground"),forumError:"",forumLoading:!1,forumReplies:{},forumReplyLoadingIds:new Set,forumExpandedPostIds:new Set,communityLeaderboard:[],communityManagers:[],communityManagersError:"",leaderboardGameweekName:"",leaderboardError:"",archiveGameweeks:[],archiveSelectedGameweek:null,archiveScores:[],archiveManagers:[],archiveManagerError:"",archiveError:"",archiveLoading:!1,challengeRequests:{incoming:[],outgoing:[]},challengeError:"",challengeStandings:{weekly:null,monthly:null},challengeStandingsError:"",walletError:"",walletConversionError:"",walletConversionMessage:"",walletConverting:!1,walletExists:!1,profileError:"",profileSaving:!1,profileSaved:!1,progressionError:"",progressionLoaded:!1,currentUserId:null,arcade:ee(Z(k.arcade,Pe)),account:le(Z(k.account,O)),wallet:ce(ae),game:pt(Ea),authenticated:!1,gameweekPick:null,rosterLock:null,rosterLockSaving:!1,autoPicking:!1,autoPickUsed:!1,rosterActionError:"",lineupSaving:!1,lineupSelectionError:"",transferOutId:null,communityUserId:null},t=new Set;let a=0,o=Promise.resolve();function r(){t.forEach(s=>s(e))}function u(s){return t.add(s),()=>t.delete(s)}async function l(){const s=++a,n=()=>s===a;e.loading=!0,e.error=null,r();try{const i=await R();if(!n()||(e.authenticated=!!i,e.currentUserId=i?.uid||null,e.progressionLoaded=!1,e.progressionError="",i||(tt(e),e.account=le(Z(k.account,O)),e.arcade=ee(Z(k.arcade,Pe)),e.wallet=ce(ae),e.walletExists=!1),r(),await xa(e,n),!n())||(i&&await Na(e,n),!n())||(i&&await Fa(e,n),!n()))return;const g=await Aa();if(!n()||(e.players=g,await Ma(e,A,n),!n()))return;h(),Jt(),!e.activePlayerId&&e.players.length>0&&(e.activePlayerId=e.players[0].id),v(`Loaded ${e.players.length} SQL-backed player records for the ${i?"authenticated":"local"} board.`)}catch(i){if(!n())return;e.players=[],e.error=i instanceof Error?i.message:String(i),console.error("Fantasy SQL registry refresh failed:",i),v(`Fantasy registry unavailable: ${e.error}`)}finally{n()&&(e.loading=!1,r())}}function c(){tt(e),e.authenticated=!1,r()}async function f(s=!0){if(!e.forumLoading){e.forumError="",e.forumLoading=!0,r();try{e.currentUserId=(await R())?.uid||null;const n=await _("/forum/posts?limit=100"),i=await n.json().catch(()=>({}));if(!n.ok)throw new Error(i.error||`forum_${n.status}`);e.chat=Array.isArray(i.posts)?i.posts:[]}catch(n){e.forumError=n instanceof Error?n.message:String(n)}if(s)try{const n=await _("/fantasy/managers"),i=await n.json().catch(()=>({}));if(!n.ok)throw new Error(i.error||`fantasy_managers_${n.status}`);e.communityManagers=Array.isArray(i.managers)?i.managers:[],e.communityManagersError=""}catch(n){e.communityManagersError=n instanceof Error?n.message:String(n)}e.forumLoading=!1,r()}}async function p(){e.leaderboardError="";try{const s=await _("/fantasy/leaderboard"),n=await s.json().catch(()=>({}));if(!s.ok)throw new Error(n.error||`leaderboard_${s.status}`);e.communityLeaderboard=Array.isArray(n.rankings)?n.rankings:[],e.leaderboardGameweekName=String(n.gameweekName||"")}catch(s){e.leaderboardError=s instanceof Error?s.message:String(s)}r()}async function m(s){try{const n=await _(`/fantasy/history/${s}/managers`),i=await n.json().catch(()=>({}));if(!n.ok)throw new Error(i.error||`fantasy_manager_history_${n.status}`);e.archiveManagers=Array.isArray(i.rankings)?i.rankings:[],e.archiveManagerError=""}catch(n){e.archiveManagers=[],e.archiveManagerError=n instanceof Error?n.message:String(n)}}async function S(s=null){e.archiveLoading=!0,e.archiveError="",e.archiveScores=[],e.archiveManagers=[],e.archiveManagerError="",r();try{const n=await _("/fantasy/history"),i=await n.json().catch(()=>({}));if(!n.ok)throw new Error(i.error||`fantasy_history_${n.status}`);e.archiveGameweeks=Array.isArray(i.gameweeks)?i.gameweeks:[];const g=Number(s),b=e.archiveGameweeks.find(w=>w.gameweek===g)||e.archiveGameweeks[0]||null;if(e.archiveSelectedGameweek=b?.gameweek??null,b){const[w]=await Promise.all([_(`/fantasy/history/${b.gameweek}/scores`),m(b.gameweek)]),E=await w.json().catch(()=>({}));if(!w.ok)throw new Error(E.error||`fantasy_history_${w.status}`);e.archiveScores=Array.isArray(E.scores)?E.scores:[]}else e.archiveScores=[],e.archiveManagers=[],e.archiveManagerError=""}catch(n){e.archiveError=n instanceof Error?n.message:String(n)}finally{e.archiveLoading=!1,r()}}async function x(s){const n=e.archiveGameweeks.find(i=>i.gameweek===Number(s));if(!(!n||e.archiveLoading)){e.archiveSelectedGameweek=n.gameweek,e.archiveScores=[],e.archiveManagers=[],e.archiveManagerError="",e.archiveError="",e.archiveLoading=!0,r();try{const[i]=await Promise.all([_(`/fantasy/history/${n.gameweek}/scores`),m(n.gameweek)]),g=await i.json().catch(()=>({}));if(!i.ok)throw new Error(g.error||`fantasy_history_${i.status}`);e.archiveScores=Array.isArray(g.scores)?g.scores:[]}catch(i){e.archiveError=i instanceof Error?i.message:String(i)}finally{e.archiveLoading=!1,r()}}}async function J(s){if(e.forumExpandedPostIds.has(s)){e.forumExpandedPostIds.delete(s),r();return}e.forumExpandedPostIds.add(s),e.forumReplyLoadingIds.add(s),r();try{const n=await _(`/forum/posts/${encodeURIComponent(s)}/replies`),i=await n.json().catch(()=>({}));if(!n.ok)throw new Error(i.error||`forum_replies_${n.status}`);e.forumReplies[s]=Array.isArray(i.replies)?i.replies:[]}catch(n){e.forumError=n instanceof Error?n.message:String(n)}finally{e.forumReplyLoadingIds.delete(s),r()}}function Y(){return e.players.find(s=>s.id===e.activePlayerId)||A()[0]||e.players[0]||null}function A(){return Array.from(e.selectedIds).map(s=>e.players.find(n=>n.id===s)).filter(Boolean)}function h(s=e.startingIds){e.startingIds=ft(A(),e.game.formation,s),_e()}function P(){return e.players.filter(s=>{const n=e.filter==="all"?!0:s.position===e.filter,i=`${s.name} ${s.team} ${s.position}`.toLowerCase(),g=e.query?i.includes(e.query):!0;return n&&g})}function $(){const n=A().reduce((i,g)=>i+Number(g.price??0),0);return Ae-n}function I(){return Number(e.wallet.availableYieldUnits??0)}function C(){return Number(e.wallet.pendingYieldUnits??0)}function F(){return Number(e.wallet.claimedYieldUnits??0)}function B(){const s=A();return s.length?s.reduce((n,i)=>n+i.stats.ovr,0)/s.length:null}function D(){return q(Math.round(e.account.xp%100+Math.min(25,e.account.trustScore/4)),8,100)}function V(){const s=Math.ceil(D()/10);return["Novice","Scout","Contender","Challenger","Vanguard","Strategist","Elite","Legend","Mythic","Apex"][s-1]}async function Se(s){if(e.autoPicking||e.rosterLockSaving)return;const n=e.players.find(w=>w.id===s);if(!n)return;const i=e.selectedIds.has(s);if(!!n.draftedBy&&n.draftedBy!==e.guestId&&!i){v(`${n.name} is already locked by another manager.`),r();return}if(!i&&e.selectedIds.size>=15){v("Squad is full. Choose Transfer out on a selected player before adding a replacement."),r();return}if(!i&&e.transferOutId){ne(s);return}if(e.rosterLock){v("Your season squad is locked. Use Transfer out to make an allowed change."),r();return}n.draftedBy,n.draftedAt,n.status;const b=await R();if(b)try{const E=await _(`/fantasy/${i?"undraft":"draft"}`,{method:"POST",body:JSON.stringify({playerId:s})});if(!E.ok){const W=await E.json().catch(()=>({}));v(`Draft action failed: ${W.error||`server_${E.status}`}.`),r();return}}catch(w){v(`Draft action failed: ${w instanceof Error?w.message:String(w)}.`),r();return}i?(e.selectedIds.delete(s),e.startingIds=e.startingIds.filter(w=>w!==s),e.game.captainId===s&&(e.game.captainId=null),n.draftedBy=null,n.draftedAt=null,n.status="available"):(e.selectedIds.add(s),n.draftedBy=b?b.uid:e.guestId,n.draftedAt=new Date().toISOString(),n.status="drafted"),e.activePlayerId=s,localStorage.setItem(k.activePlayer,s),fe(),h(),X(),ue(2,.65),e.gameweekPick&&(e.gameweekPick.status="unconfirmed"),G(),v(`${n.name} ${i?"released":"drafted"} ${b?"to your saved SQL squad":"into this browser-only squad"}.`),r()}function L(s){if(!e.rosterLock){v("Lock your season squad before making transfers."),r();return}if(!e.selectedIds.has(s)){v("Select a player already in your squad to transfer out."),r();return}e.filter="all",e.query="",localStorage.setItem(k.filter,e.filter),localStorage.setItem(k.query,e.query),e.transferOutId=s,e.activePlayerId=s,v("Transfer out selected. Search all available players or filter by position to choose a replacement."),r()}function H(){e.transferOutId=null,v("Transfer mode cancelled."),r()}async function ne(s){if(e.autoPicking||e.rosterLockSaving)return;const n=e.players.find(M=>M.id===e.transferOutId),i=e.players.find(M=>M.id===s);if(!n||!i||n.id===i.id){v("Choose a different available player to complete the transfer."),r();return}if(e.selectedIds.has(i.id)){v("That player is already in your squad. Choose an available replacement."),r();return}if(!!i.draftedBy&&i.draftedBy!==e.guestId){v(`${i.name} is already locked by another manager.`),r();return}const b=$()+Number(n.price??0);if(Number(i.price??0)>b){v(`Transfer blocked: ${i.name} costs £${Number(i.price??0).toFixed(1)}m but only £${b.toFixed(1)}m is available.`),r();return}const w=A().filter(M=>M.id!==n.id),E=Ia[i.position];if(!E||w.filter(M=>M.position===i.position).length>=E){v(`Transfer blocked: your squad already has the maximum number of ${i.position} players.`),r();return}if(w.filter(M=>M.team===i.team).length>=3){v(`Transfer blocked: your squad can have no more than 3 players from ${i.team}.`),r();return}const W=await R();if(W)try{const M=await _("/fantasy/transfer",{method:"POST",body:JSON.stringify({outgoingPlayerId:n.id,incomingPlayerId:i.id})});if(!M.ok){const ke=await M.json().catch(()=>({}));v(`Transfer failed: ${ke.error||`server_${M.status}`}.`),r();return}}catch(M){v(`Transfer failed: ${M instanceof Error?M.message:String(M)}.`),r();return}e.selectedIds.delete(n.id),e.selectedIds.add(i.id),e.startingIds=e.startingIds.filter(M=>M!==n.id),n.draftedBy=null,n.draftedAt=null,n.status="available",i.draftedBy=W?W.uid:e.guestId,i.draftedAt=new Date().toISOString(),i.status="drafted",e.game.captainId===n.id&&(e.game.captainId=i.id),e.game.freeTransfers>0?e.game.freeTransfers-=1:e.game.transferHits+=1,e.rosterLock&&(e.rosterLock.playerIds=Array.from(e.selectedIds)),e.transferOutId=null,e.activePlayerId=i.id,fe(),h(),X(),e.gameweekPick&&(e.gameweekPick.status="unconfirmed"),G(),v(`${n.name} transferred out for ${i.name}${W?" in your saved SQL squad":" in this browser-only squad"}.`),r()}async function St(){if(e.rosterLock){v("Your season squad is locked. Transfers remain available; the full squad cannot be cleared."),r();return}const s=A();if(!s.length){v("No locked players on the board to clear."),r();return}const n=await R();if(n){if(!window.confirm(`Clear all ${s.length} players from your saved squad? This cannot be undone.`))return;try{const i=await _("/fantasy/squad/clear",{method:"POST"});if(!i.ok){const g=await i.json().catch(()=>({}));v(`Squad clear failed: ${g.error||`server_${i.status}`}.`),r();return}}catch(i){v(`Squad clear failed: ${i instanceof Error?i.message:String(i)}.`),r();return}}e.selectedIds=new Set,e.startingIds=[],e.game.captainId=null,e.game.freeTransfers=1,e.game.transferHits=0,e.transferOutId=null,fe(),_e(),X(),ue(1,.3),e.gameweekPick=null,G(),v(n?"Saved squad cleared from SQL.":"Browser-only squad cleared."),r()}async function $t(){if(e.rosterLock){v("Your season squad is already locked. Use transfers to change players."),r();return}const s=A();if(s.length===15&&!window.confirm("Replace your current 15-player squad with a different auto-picked squad?"))return;const n=ma(s.length===15?[]:s,e.players,Array.from(e.selectedIds));if(!n){e.rosterActionError="A different complete squad could not be built from the available players. Keep your current picks or try again.",v(e.rosterActionError),r();return}e.autoPicking=!0,e.rosterActionError="",r();try{const i=await R(),g=n.map(w=>w.id);if(i){const w=await _("/fantasy/squad/replace",{method:"POST",body:JSON.stringify({playerIds:g})}),E=await w.json().catch(()=>({}));if(!w.ok)throw new Error(E.error||`server_${w.status}`)}const b=new Set(g);e.players.forEach(w=>{e.selectedIds.has(w.id)&&!b.has(w.id)&&(w.draftedBy=null,w.draftedAt=null,w.status="available"),b.has(w.id)&&(w.draftedBy=i?i.uid:e.guestId,w.draftedAt=new Date().toISOString(),w.status="drafted")}),e.selectedIds=b,e.game.captainId=null,e.transferOutId=null,e.gameweekPick=null,e.activePlayerId=n[0]?.id||e.activePlayerId,e.autoPickUsed=!0,fe(),h(),X(),G(),v(`Auto-picked a complete 15-player squad${i?" and saved it to your account":" for this browser"}. You can generate a different one before locking.`)}catch(i){e.rosterActionError=nt(i),v(`Auto-pick failed: ${e.rosterActionError}.`)}finally{e.autoPicking=!1,r()}}function ze(){const s=A();if(s.length!==15)return!1;const n={GK:0,DEF:0,MID:0,FW:0},i=new Map;let g=0;for(const b of s)n[b.position]=(n[b.position]||0)+1,i.set(b.team,(i.get(b.team)||0)+1),g+=Number(b.price);return n.GK===2&&n.DEF===5&&n.MID===5&&n.FW===3&&[...i.values()].every(b=>b<=3)&&g<=Ae}async function _t(){if(e.rosterLock||!ze()){v(e.rosterLock?"Your season squad has already been locked.":"Complete a valid 15-player squad before locking registration."),r();return}const s=await R();if(window.confirm("Lock these 15 players for the season? You can still make transfers, but you cannot clear or rebuild the squad.")){e.rosterLockSaving=!0,e.rosterActionError="",r();try{if(!s){e.rosterLock={seasonKey:mt(),confirmedAt:new Date().toISOString(),playerIds:Array.from(e.selectedIds),localOnly:!0},G(),v("Your season squad is locked in this browser. Sign in to sync it to your account.");return}const n=await _("/fantasy/squad/lock",{method:"POST"}),i=await n.json().catch(()=>({}));if(!n.ok)throw new Error(i.error||`server_${n.status}`);if(!i.rosterLock?.confirmedAt||!Array.isArray(i.rosterLock.playerIds))throw new Error("The server did not return the saved season registration.");e.rosterLock=i.rosterLock,G(),e.gameweekPick&&(e.gameweekPick.status="unconfirmed"),v("Your 15-player season squad is locked. Transfers remain available; formation and weekly picks are managed separately.")}catch(n){e.rosterActionError=nt(n),v(`Season squad was not locked: ${e.rosterActionError}.`)}finally{e.rosterLockSaving=!1,r()}}}async function kt(){const s=await R();if(!e.rosterLock){v("Lock your 15-player season squad before confirming a weekly lineup."),r();return}const n=Array.from(e.selectedIds),i=de().map(g=>g.id);if(n.length!==15||i.length!==11){v("A complete 15-player squad and valid starting XI are required before confirmation."),r();return}if(!e.game.captainId||!i.includes(e.game.captainId)){v("Choose a captain from your starting XI before confirmation."),r();return}e.lineupSaving=!0,r();try{let g={};if(s){const b=await _("/fantasy/squad/confirm",{method:"POST",body:JSON.stringify({playerIds:n,startingPlayerIds:i,formation:e.game.formation,captainId:e.game.captainId})});if(g=await b.json().catch(()=>({})),!b.ok){v(`Lineup confirmation failed: ${g.error||`server_${b.status}`}.`);return}}e.gameweekPick={gameweekKey:g.gameweekKey||"current",playerIds:n,startingPlayerIds:i,formation:e.game.formation,captainId:e.game.captainId,status:"confirmed",confirmedAt:g.confirmedAt||new Date().toISOString()},G(),v(s?"Starting XI confirmed and saved to your account.":"Starting XI confirmed in this browser. Sign in to sync it to your account.")}catch(g){v(`Lineup confirmation failed: ${g instanceof Error?g.message:String(g)}.`)}finally{e.lineupSaving=!1,r()}}function It(){const s=e.gameweekPick;if(!s||s.status!=="confirmed")return null;const n=(b,w)=>{const E=[...b].sort(),W=[...w].sort();return E.length===W.length&&E.every((M,ke)=>M===W[ke])},i=Array.from(e.selectedIds),g=de().map(b=>b.id);return s.formation===e.game.formation&&s.captainId===e.game.captainId&&n(s.playerIds,i)&&n(s.startingPlayerIds,g)?s.confirmedAt:null}function Et(s){e.filter=s,localStorage.setItem(k.filter,s),r()}function Pt(s){e.query=s,localStorage.setItem(k.query,s),r()}function At(s){e.activePlayerId=s,localStorage.setItem(k.activePlayer,s),r()}function Mt(s){e.forumRoom=Re(),localStorage.setItem(k.forumRoom,e.forumRoom),r()}function Ct(s){if(["3-4-3","3-5-2","4-3-3","4-4-2","4-5-1","5-2-3","5-3-2","5-4-1"].includes(s)){if(!e.rosterLock){v("Lock your season squad first. Formation is managed with your weekly starting XI."),r();return}e.game.formation=s,h(),e.startingIds.includes(e.game.captainId)||(e.game.captainId=null),X(),v(`Formation set to ${s}. Confirm your XI to save the change.`),r()}}function Lt(s){if(!e.rosterLock){v("Lock your season squad before setting a weekly captain."),r();return}if(!e.startingIds.includes(s)){v("Choose your captain from the starting XI."),r();return}e.game.captainId=s,X();const n=e.players.find(i=>i.id===s);v(`${n?.name||"Selected player"} is now captain. Confirm your XI to save the change.`),r()}function de(){const s=A();return e.startingIds.map(n=>s.find(i=>i.id===n)).filter(Boolean)}function Nt(){const s=de();return!!e.rosterLock&&e.selectedIds.size===15&&s.length===11&&s.some(n=>n.id===e.game.captainId)}function Ft(s){if(!e.rosterLock)return e.lineupSelectionError="Lock your 15-player season squad before choosing a weekly starting XI.",r(),!1;const n=ga(A(),e.startingIds,e.game.formation,s);return n.error?(e.lineupSelectionError=n.error,v(n.error),r(),!1):(e.lineupSelectionError="",e.startingIds=n.startingIds,_e(),e.startingIds.includes(e.game.captainId)||(e.game.captainId=null),X(),e.gameweekPick&&(e.gameweekPick.status="unconfirmed"),G(),r(),!0)}function Tt(s=100){return e.communityLeaderboard.slice(0,s).map(n=>({id:String(n.userId),name:String(n.name||"Manager"),points:Number(n.weeklyPoints),stars:0,weeklyPoints:Number(n.weeklyPoints),managerRank:Number(n.managerRank),active:!0}))}function xt(s){e.communityUserId=s,r()}async function qt(s){const n=String(s||"").trim();if(!n)return!1;e.forumError="";try{const i=await _("/forum/posts",{method:"POST",body:JSON.stringify({room:e.forumRoom,text:n})}),g=await i.json().catch(()=>({}));if(!i.ok)throw new Error(g.error||`forum_post_${i.status}`);if(!g.post?.id)throw new Error("forum_post_response_invalid");e.chat=[...e.chat.filter(b=>b.id!==g.post.id),g.post]}catch(i){return e.forumError=i instanceof Error?i.message:String(i),r(),!1}return r(),!0}async function Bt(s,n,i){const g=String(n||"").trim();if(!g)return!1;e.forumError="";try{const b=await _(`/forum/posts/${encodeURIComponent(s)}/replies`,{method:"POST",body:JSON.stringify({text:g,...i?{replyToId:i}:{}})}),w=await b.json().catch(()=>({}));if(!b.ok)throw new Error(w.error||`forum_reply_${b.status}`);if(!w.reply?.id)throw new Error("forum_reply_response_invalid");e.forumReplies[s]=[...e.forumReplies[s]||[],w.reply],e.chat=e.chat.map(E=>E.id===s?{...E,replyCount:(Number(E.replyCount)||0)+1}:E),e.forumExpandedPostIds.add(s)}catch(b){return e.forumError=b instanceof Error?b.message:String(b),r(),!1}return r(),!0}async function $e(){e.challengeError="",e.challengeStandingsError="",e.challengeStandings={weekly:null,monthly:null};try{const s=await _("/fantasy/challenges"),n=await s.json().catch(()=>({}));if(!s.ok)throw new Error(n.error||`challenges_${s.status}`);e.challengeRequests={incoming:Array.isArray(n.incoming)?n.incoming:[],outgoing:Array.isArray(n.outgoing)?n.outgoing:[]}}catch(s){e.challengeError=s instanceof Error?s.message:String(s)}try{const s=await _("/fantasy/competitions/standings"),n=await s.json().catch(()=>({}));if(!s.ok)throw new Error(n.error||`competition_standings_${s.status}`);if(!n.weekly||!n.monthly||!Array.isArray(n.weekly.rankings)||!Array.isArray(n.monthly.rankings))throw new Error("competition_standings_response_invalid");e.challengeStandings={weekly:n.weekly,monthly:n.monthly}}catch(s){e.challengeStandingsError=s instanceof Error?s.message:String(s)}r()}async function Dt(s,n){if(s){e.challengeError="";try{const i=await _("/fantasy/challenges",{method:"POST",body:JSON.stringify({opponentId:s,...n?{sourcePostId:n}:{}})}),g=await i.json().catch(()=>({}));if(!i.ok)throw new Error(g.error||`challenge_${i.status}`);e.communityUserId=s,await $e()}catch(i){e.challengeError=i instanceof Error?i.message:String(i),r()}}}async function Rt(s,n){e.challengeError="";try{const i=await _(`/fantasy/challenges/${encodeURIComponent(s)}/respond`,{method:"POST",body:JSON.stringify({decision:n})}),g=await i.json().catch(()=>({}));if(!i.ok)throw new Error(g.error||`challenge_response_${i.status}`);await $e()}catch(i){const g=i instanceof Error?i.message:String(i);e.challengeError={challenger_lineup_not_confirmed:"The challenger must confirm a valid starting lineup before this challenge can be accepted.",target_lineup_not_confirmed:"Confirm a valid starting lineup before accepting this challenge."}[g]||g,r()}}function Ot(){e.chat=[],Xe(),v("Forum stream cleared."),r()}function Gt(s,n){const i=Me.find(E=>E.id===s);if(!i)return;const g=i.choices.find(E=>E.id===n);if(!g)return;const b=!!g.correct;e.arcade.answers[s]||(e.arcade.answers[s]={choiceId:n,correct:b,answeredAt:new Date().toISOString()},e.arcade.round=Math.min(Me.length,Object.keys(e.arcade.answers).length+1),b?(e.arcade.score+=g.points,e.arcade.streak+=1,ue(4,1.2)):(e.arcade.streak=0,ue(1,.15)),Qe(),v(b?`Arcade round won: ${i.prompt}`:`Arcade miss: ${i.prompt}`),r())}function Ut(){e.arcade=ee(Pe),Qe(),v("Arcade run reset."),r()}function v(s){e.chat.push({role:"system",room:e.forumRoom,text:s,time:new Date().toISOString()}),e.chat=e.chat.slice(-80),Xe()}async function jt(){r()}function Ht(s,n){["displayName","bio"].includes(s)&&(e.account[s]=String(n||"").slice(0,s==="bio"?180:48),e.profileSaved=!1,pe())}async function Wt(s){const n={displayName:String(s.displayName||"").trim().slice(0,48),bio:String(s.bio||"").trim().slice(0,180),payoutAddress:String(s.payoutAddress||"").trim(),payoutNetwork:String(s.payoutNetwork||"")};e.account={...e.account,...n},e.profileError="",e.profileSaved=!1,e.profileSaving=!0,r();try{const i=await _("/fantasy/me/profile",{method:"PUT",body:JSON.stringify(n)}),g=await i.json().catch(()=>({}));if(!i.ok)throw new Error(g.error||`fantasy_profile_${i.status}`);return e.account=le(g.profile||n),e.profileSaved=!0,pe(),!0}catch(i){return e.profileError=i instanceof Error?i.message:String(i),!1}finally{e.profileSaving=!1,r()}}async function Yt(){if(!e.authenticated||e.walletConverting)return!1;const s=Number(e.wallet.fundedCoins??0),n=Number(e.wallet.conversionPreview?.minimumWithdrawalCredits??1e3);if(!Number.isSafeInteger(s)||s<n)return e.walletConversionError=`At least ${n} funded credits are required to convert.`,e.walletConversionMessage="",r(),!1;e.walletConverting=!0,e.walletConversionError="",e.walletConversionMessage="",r();try{const i=await _("/fantasy/me/convert-coins",{method:"POST",body:JSON.stringify({coinsToConvert:s,idempotencyKey:globalThis.crypto.randomUUID()})}),g=await i.json().catch(()=>({}));if(!i.ok)throw new Error(g.error||`coin_conversion_${i.status}`);const b=await _("/fantasy/me/wallet"),w=await b.json().catch(()=>({}));if(!b.ok)throw new Error(w.error||`wallet_${b.status}`);return e.wallet=ce(w.wallet||ae),e.walletConversionMessage=`${g.conversion.amountMinor} cents were converted to available earnings.`,!0}catch(i){return e.walletConversionError=i instanceof Error?i.message:String(i),!1}finally{e.walletConverting=!1,r()}}function Kt(s=10){return[...e.players].sort((n,i)=>{const g=i.stats.ovr-n.stats.ovr;return g!==0?g:i.stats.shotProgress-n.stats.shotProgress}).slice(0,s)}function zt(s){const n={arena:{title:"Goal Diggers Fantasy",eyebrow:"Fantasy selector",description:"Drafts, community, challenges, and profile in one fantasy board."},fantasy:{title:"Goal Diggers Fantasy",eyebrow:"Goal Diggers Fantasy",description:"Draft, community, head-to-head, leaderboard, and personal profile in one fantasy selector."},challenge:{title:"Head to Head",eyebrow:"Goal Diggers Fantasy",description:"Direct fantasy matchups, kept separate from the community shout stream."},draft:{title:"Draft Room",eyebrow:"Fantasy Command",description:"FIFA-style player cards, the live table, and growth radar in one focused draft flow."},lineup:{title:"Formation & Team Selection",eyebrow:"Matchday setup",description:"Set your shape, starting XI, and captain for the gameweek."},trust:{title:"Trust Center",eyebrow:"Account & Wallet",description:"Manage your account profile and preferences."},community:{title:"Forums",eyebrow:"The Forum",description:"Public match threads, manager posts, replies, and challenges."},leaderboard:{title:"Leaderboard",eyebrow:"The Table",description:"Real-time standings, user progression, and performance tiers."},history:{title:"FPL History",eyebrow:"Official Archive",description:"Browse official player points from completed gameweeks."},forum:{title:"Forum",eyebrow:"The Forum",description:"One room for every manager: the Banter Ground."},nexus:{title:"The Nexus",eyebrow:"Challenge & Fantasy",description:"Build your squad, challenge managers, and track your growth."},profile:{title:"User Profile",eyebrow:"Private Profile",description:"Manage your personal profile and account settings."},arcade:{title:"The Arcade",eyebrow:"Gamified Box",description:"Quizzes, quick challenges, and your activity score."}};return n[s]||n.draft}function ue(s,n){e.account.xp+=s,e.account.trustScore=q(e.account.trustScore+n,0,100),Je(),pe()}function Jt(){e.account.lastActiveAt=new Date().toISOString(),Je(),pe()}function Je(){e.account.level=Math.max(1,Math.floor(e.account.xp/100)+1)}function fe(){localStorage.setItem(k.selectedIds,JSON.stringify(Array.from(e.selectedIds))),G()}function _e(){localStorage.setItem(k.startingIds,JSON.stringify(e.startingIds)),G()}function Xe(){localStorage.setItem(k.chat,JSON.stringify(e.chat))}function Qe(){if(e.authenticated){Ve();return}localStorage.setItem(k.arcade,JSON.stringify(e.arcade))}function pe(){if(e.authenticated){Ve();return}const{payoutAddress:s,payoutNetwork:n,...i}=e.account;localStorage.setItem(k.account,JSON.stringify(i))}function Ve(){if(!e.authenticated||!e.progressionLoaded)return Promise.resolve();const s={xp:e.account.xp,trustScore:e.account.trustScore,arcade:JSON.parse(JSON.stringify(e.arcade))};return o=o.then(async()=>{const n=await _("/fantasy/me/progression",{method:"PUT",body:JSON.stringify(s)}),i=await n.json().catch(()=>({}));if(!n.ok)throw new Error(i.error||`fantasy_progression_save_${n.status}`);const g=i.progress;e.account.xp===s.xp&&(e.account.xp=Math.max(e.account.xp,Number(g?.xp)||0),e.account.level=Math.floor(e.account.xp/100)+1),e.account.trustScore===s.trustScore&&(e.account.trustScore=Math.max(e.account.trustScore,Number(g?.trustScore)||0)),JSON.stringify(e.arcade)===JSON.stringify(s.arcade)&&(e.arcade=ee(g?.arcade)),e.progressionError="",r()}).catch(n=>{e.progressionError=n instanceof Error?n.message:String(n),console.error("Fantasy account progression could not be saved:",n),r()}),o}function X(){localStorage.setItem(k.game,JSON.stringify(e.game)),G()}function G(){e.authenticated||localStorage.setItem(k.guestSquad,JSON.stringify({playerIds:Array.from(e.selectedIds),startingPlayerIds:e.startingIds,game:e.game,rosterLock:e.rosterLock,gameweekPick:e.gameweekPick,autoPickUsed:e.autoPickUsed}))}return{state:e,onChange:u,refresh:l,clearAccountSquad:c,getActivePlayer:Y,getSelectedPlayers:A,getFilteredPlayers:P,getBudgetRemaining:$,getSquadBudget:()=>Ae,getAvailableYieldUnits:I,getPendingYieldUnits:C,getClaimedYieldUnits:F,getAverageOvr:B,getProgressionPercent:D,getProgressionLabel:V,getStartingPlayers:de,canConfirmLineup:Nt,canLockSeasonRoster:ze,toggleStartingPlayer:Ft,getLineupConfirmation:It,getCommunityLeaderboard:Tt,refreshForum:f,refreshLeaderboard:p,refreshHistory:S,selectHistoryGameweek:x,loadForumReplies:J,replyToPost:Bt,refreshChallenges:$e,convertFundedCoins:Yt,createChallenge:Dt,respondToChallenge:Rt,togglePlayer:Se,autoPickSquad:$t,lockSeasonRoster:_t,beginTransfer:L,cancelTransfer:H,completeTransfer:ne,clearBoard:St,confirmLineup:kt,setFilter:Et,setQuery:Pt,setActivePlayer:At,setForumRoom:Mt,setFormation:Ct,setCaptain:Lt,setCommunityUser:xt,postChat:qt,clearChat:Ot,answerArcadeQuestion:Gt,resetArcade:Ut,sendArcadeRound:jt,updateProfile:Ht,saveProfile:Wt,getTopPlayers:Kt,getRouteDescriptor:zt,ARCADE_QUESTIONS:Me,renderPlayerCard:Ra,renderRadarPanel:Ga,renderPitchBoard:Oa,renderSquadTable:Ua,renderStatBar:me,renderBadge:ja}}async function Aa(){const e=await ya(`${gt}/fantasy/players`);if(!e.ok){const o=await e.json().catch(()=>({}));throw new Error(o.error||`player feed ${e.status}`)}const t=await e.json(),a=Array.isArray(t.players)?t.players:[];if(!a.length)throw new Error("empty SQL player registry");return a.map(Ca).sort((o,r)=>{const u=r.stats.ovr-o.stats.ovr;return u!==0?u:r.stats.selectedByPercent-o.stats.selectedByPercent||rt[o.position]-rt[r.position]})}async function _(e,t={}){const a=await da();return a?fetch(`${gt}${e}`,{...t,headers:{...t.headers||{},Authorization:"Bearer "+a,"Content-Type":"application/json"}}):new Response(JSON.stringify({success:!1,error:"auth_required"}),{status:401,headers:{"Content-Type":"application/json"}})}async function Ma(e,t,a=()=>!0){const o=await R();if(!o){if(!a())return;const c=_a(Z(k.guestSquad,null),e.players,e.guestId);c&&Object.assign(e,c);return}const r=await _("/fantasy/me/squad");if(!a())return;if(!r.ok)throw new Error(`squad ${r.status}`);const u=await r.json();if(!a())return;e.gameweekPick=u.gameweekPick||null,e.rosterLock=u.rosterLock||null,e.gameweekPick&&(e.game.formation=e.gameweekPick.formation,e.game.captainId=e.gameweekPick.captainId,saveGame());const l=Array.isArray(u.squad)?u.squad.map(c=>String(c.playerId||c.id)).filter(Boolean):[];e.selectedIds=new Set(l),e.startingIds=ft(t(),e.game.formation,e.gameweekPick?.startingPlayerIds||e.startingIds),e.selectedIds.forEach(c=>{const f=e.players.find(p=>p.id===c);f&&(f.draftedBy=o.uid,f.status="drafted")}),localStorage.setItem(k.selectedIds,JSON.stringify([...e.selectedIds])),localStorage.setItem(k.startingIds,JSON.stringify(e.startingIds))}function Ca(e){const t=String(e.id||e.player_id||"");if(!/^player_\d+$/.test(t))throw new Error("invalid SQL player registry record");return Ba({id:t,name:String(e.name||"Unnamed Player"),team:String(e.team||"UNK"),position:La(e.position),price:Number(e.price??0),form:Number(e.form??0),pointsPerGame:Number(e.pointsPerGame??e.points??0),totalPoints:Number(e.totalPoints??e.points??0),selectedByPercent:Number(e.selectedByPercent??0),chanceOfPlayingNext:e.chanceOfPlayingNext??88,status:String(e.status||"AVAILABLE"),draftedBy:e.draftedBy??null,draftedAt:e.draftedAt??null})}function La(e){const t=String(e||"MID").toUpperCase();return t==="FWD"?"FW":t==="GOALKEEPER"?"GK":t}function le(e){const t=Math.max(0,Number(e.xp??O.xp)),a=String(e.displayName||O.displayName);return{displayName:a==="Guest agent"?O.displayName:a,bio:String(e.bio||O.bio),payoutAddress:String(e.payoutAddress||""),payoutNetwork:String(e.payoutNetwork||""),trustScore:q(Number(e.trustScore??O.trustScore),0,100),xp:t,level:Math.max(1,Number(e.level??Math.floor(t/100)+1)),accountLock:String(e.accountLock||O.accountLock),createdAt:String(e.createdAt||O.createdAt),lastActiveAt:String(e.lastActiveAt||O.lastActiveAt)}}function ce(e){const t=e&&typeof e=="object"?e:{},a=o=>{const r=Number(o);return Number.isSafeInteger(r)&&r>0?r:0};return{...t,coins:Number.isSafeInteger(Number(t.coins))&&Number(t.coins)>=0?Number(t.coins):0,fundedCoins:Number.isSafeInteger(Number(t.fundedCoins))&&Number(t.fundedCoins)>=0?Number(t.fundedCoins):0,availableEarningsMinor:Number.isSafeInteger(Number(t.availableEarningsMinor))&&Number(t.availableEarningsMinor)>=0?Number(t.availableEarningsMinor):0,availableYieldUnits:a(t.availableYieldUnits),pendingYieldUnits:a(t.pendingYieldUnits),claimedYieldUnits:a(t.claimedYieldUnits),skipMode:!!(t.skipMode??ae.skipMode)}}async function Na(e,t=()=>!0){e.profileError="";try{const a=await _("/fantasy/me/profile"),o=await a.json().catch(()=>({}));if(!t())return;if(!a.ok)throw new Error(o.error||`fantasy_profile_${a.status}`);o.profile&&typeof o.profile=="object"&&(e.account=le({...e.account,...o.profile}))}catch(a){t()&&(e.profileError=a instanceof Error?a.message:String(a))}}async function Fa(e,t=()=>!0){e.progressionError="";const a={xp:Math.max(0,Number(e.account.xp)||0),trustScore:q(Number(e.account.trustScore??O.trustScore),0,100),arcade:ee(e.arcade)},o=a.xp>0||a.trustScore>O.trustScore||a.arcade.score>0||a.arcade.streak>0||Object.keys(a.arcade.answers).length>0,r=e.currentUserId,u=r?`firestorm.progressImported.${r}.${e.guestId}`:"";try{if(r&&o&&!localStorage.getItem(u)){const f=window.confirm(`This browser has ${a.xp} XP and local Arcade progress. Import it into this signed-in account? Existing account progress will be preserved.`);if(!t())return;if(f){const p=await _("/fantasy/me/progression/import",{method:"POST",body:JSON.stringify({guestId:e.guestId,progress:a})}),m=await p.json().catch(()=>({}));if(!p.ok)throw new Error(m.error||`progress_import_${p.status}`)}localStorage.setItem(u,f?"imported":"declined")}const l=await _("/fantasy/me/progression"),c=await l.json().catch(()=>({}));if(!t())return;if(!l.ok)throw new Error(c.error||`fantasy_progression_${l.status}`);Ta(e,c.progress),e.progressionLoaded=!0}catch(l){if(!t())return;e.progressionError=l instanceof Error?l.message:String(l),console.error("Fantasy account progression could not be loaded:",l)}}function Ta(e,t){if(!t||typeof t!="object")throw new Error("The account progression response is invalid.");const a=Math.max(0,Number(t.xp)||0);e.account=le({...e.account,xp:a,trustScore:t.trustScore,level:Math.floor(a/100)+1}),e.arcade=ee(t.arcade)}async function xa(e,t=()=>!0){if(await R()&&t()){e.wallet=ce(ae),e.walletExists=!1,e.walletError="";try{const o=await _("/fantasy/me/wallet"),r=await o.json().catch(()=>({}));if(!t())return;if(!o.ok)throw new Error(r.error||`wallet_${o.status}`);e.walletExists=r.exists===!0,e.wallet=ce(r.wallet||ae)}catch(o){t()&&(e.walletError=o instanceof Error?o.message:String(o))}}}function Re(){return"banter-ground"}function qa(e){return Array.isArray(e)?e.filter(t=>["global","banter-ground"].includes(t?.room)).map(t=>({...t,room:t?.room==="global"?"banter-ground":Re(t?.room)})):[]}function Ba(e){const t=Da(e);return{...e,id:String(e.id),position:String(e.position||"MID").toUpperCase(),team:String(e.team||"UNK"),stats:t}}function Da(e){const t=String(e.position||"MID").toUpperCase(),a=Number(e.form??0),o=Number(e.pointsPerGame??0),r=Number(e.totalPoints??0),u=Number(e.selectedByPercent??0),l=Number(e.price??0),c=e.chanceOfPlayingNext==null?88:Number(e.chanceOfPlayingNext),f={GK:-2,DEF:5,MID:9,FW:11}[t]||0,p=q(Math.round(34+o*8.2+a*5.2+r/40+u/5+l*2.2+f),45,99),m=q(Math.round(p*.43+(t==="FW"?18:t==="MID"?14:6)),20,99),S=q(Math.round(p*.46+a*4+(t==="MID"?12:5)),20,99),x=q(Math.round(p*.39+o*11.5+(t==="FW"?18:t==="MID"?10:0)),20,99),J=q(Math.round(c*.6+r/18+(t==="DEF"?12:0)),20,99),Y=q(Math.round(p*.5+(t==="DEF"?16:t==="MID"?10:5)),20,99),A=q(Math.round((p+a*9+o*7)/3),30,99),h=q(Math.round((x+o*8+a*3)/2),20,99),P=q(Math.round((A+h)/2),20,99),$=p>=92?"Tier V":p>=86?"Tier IV":p>=78?"Tier III":p>=68?"Tier II":"Tier I",I=p>=92?"mythic":p>=86?"elite":p>=78?"rare":"core";return{ovr:p,pace:m,agility:S,shooting:x,durability:J,tactical:Y,progression:A,accuracy:h,shotProgress:P,selectedByPercent:u,tier:$,rarity:I}}function ee(e){return{score:Number(e.score??0),streak:Number(e.streak??0),round:Number(e.round??1),answers:typeof e.answers=="object"&&e.answers?e.answers:{}}}function Ra(e,t={}){const{active:a=!1,selected:o=!1,locked:r=!1,transferOut:u=!1,transferTarget:l=!1,canSelect:c=!0,canTransfer:f=!0}=t,p=e.stats;return`
        <article class="draft-card ${a?"is-active":""} ${o?"is-selected":""} ${r?"is-locked":""} ${u?"is-transfer-out":""}" data-action="focus-player" data-player-id="${N(e.id)}">
            <div class="draft-card__top">
                <div class="draft-card__avatar" aria-hidden="true">${N(e.name.split(/\s+/).map(m=>m[0]).slice(0,2).join(""))}</div>
                <div>
                    <div class="draft-card__meta">
                        <span>${N(e.team)}</span>
                        <span>${N(e.position)}</span>
                    </div>
                    <h3 class="draft-card__name">${N(e.name)}</h3>
                </div>
                <div class="draft-card__rating">
                    <strong>${p.ovr}</strong>
                    <span>OVR</span>
                </div>
            </div>
            <div class="draft-card__mid">
                <div class="draft-card__football-stats">
                    <span><strong>${Number(e.totalPoints??0)}</strong> pts</span>
                    <span><strong>${Number(e.goals??e.saves??0)}</strong> ${e.position==="GK"?"saves":"goals"}</span>
                    <span><strong>${Number(e.assists??e.cleanSheets??0)}</strong> ${e.position==="GK"?"CS":"assists"}</span>
                    <span><strong>${Number(e.minutes??0).toLocaleString()}</strong> min</span>
                </div>
                ${me("Pace / Agility",p.pace,p.agility)}
                ${me("Shooting / Finishing",p.shooting,p.shotProgress)}
                ${me("Durability / Stamina",p.durability,p.tactical)}
            </div>
            <div class="draft-card__footer">
                <span>Form ${Number(e.form??0).toFixed(1)}</span>
                <span>£${Number(e.price??0).toFixed(1)}m</span>
                ${u?'<button type="button" class="draft-card__action is-transfer" data-action="cancel-transfer">Cancel</button>':o&&f?`<button type="button" class="draft-card__action is-transfer" data-action="transfer-out" data-player-id="${N(e.id)}">Transfer out</button>`:o&&c?`<button type="button" class="draft-card__action" data-action="toggle-player" data-player-id="${N(e.id)}">Remove</button>`:o?'<span class="draft-card__action is-selected">In squad</span>':l?`<button type="button" class="draft-card__action is-transfer" data-action="transfer-in" data-player-id="${N(e.id)}">Transfer in</button>`:r?'<span class="draft-card__action is-selected">Locked</span>':c?`<button type="button" class="draft-card__action" data-action="toggle-player" data-player-id="${N(e.id)}">Select</button>`:'<span class="draft-card__action is-selected">Registration locked</span>'}
            </div>
            <div class="draft-card__badge ${p.rarity}"></div>
        </article>
    `}function me(e,t,a){return`
        <div class="draft-card__metric">
            <div class="draft-card__metric-head">
                <span>${N(e)}</span>
                <span>${t} / ${a}</span>
            </div>
            <div class="bar"><span style="width:${Math.min(100,Math.max(t,a))}%"></span></div>
        </div>
    `}function Oa(e){const t=e.getStartingPlayers(),[a,o,r]=e.state.game.formation.split("-").map(Number);return[{position:"GK",label:"Goalkeeper",count:1,hint:"Anchor"},{position:"DEF",label:"Defender",count:a,hint:"Back line"},{position:"MID",label:"Midfielder",count:o,hint:"Engine room"},{position:"FW",label:"Forward",count:r,hint:"Finishers"}].map(l=>{const c=t.filter(p=>p.position===l.position),f=[];for(let p=0;p<l.count;p+=1){const m=c[p];f.push(m?`
                    <article class="slot is-filled ${m.id===e.state.activePlayerId?"is-selected":""}" data-action="focus-player" data-player-id="${N(m.id)}">
                        <div class="slot__name">${N(m.name)}</div>
                        <div class="slot__meta">
                            <span>${N(m.team)}</span>
                            <span class="slot__badge">${m.stats.ovr}</span>
                        </div>
                    </article>
                `:`
                    <article class="slot">
                        <div class="slot__name">Open ${l.position} slot</div>
                        <div class="slot__meta">
                            <span>${N(l.hint)}</span>
                            <span class="slot__badge">${p+1}/${l.count}</span>
                        </div>
                    </article>
                `)}return`
            <div class="line-row">
                <div class="line-label">
                    <strong>${l.position}</strong>
                    <span>${l.label} · ${l.count} slots</span>
                </div>
                <div class="line-slots">${f.join("")}</div>
            </div>
        `}).join("")}function Ga(e){const t=e?e.stats:{progression:50,accuracy:50,agility:50,durability:50,tactical:50},a=[t.progression,t.accuracy,t.agility,t.durability,t.tactical],o=420,r=210,u=210,l=138,c=4,f=-Math.PI/2,p=["Progression","Accuracy","Agility","Durability","Tactical"].map(($,I)=>f+Math.PI*2*I/5),m=[];for(let $=c;$>=1;$-=1){const I=l/c*$,C=p.map(F=>{const B=se(r,u,I,F);return`${B.x},${B.y}`}).join(" ");m.push(`<polygon class="grid-line" points="${C}"></polygon>`)}const S=p.map($=>{const I=se(r,u,l,$);return`<line class="axis-line" x1="${r}" y1="${u}" x2="${I.x}" y2="${I.y}"></line>`}).join(""),x=["Progression","Accuracy","Agility","Durability","Tactical"].map(($,I)=>{const C=se(r,u,l+22,p[I]),F=C.x<r-10?"end":C.x>r+10?"start":"middle",B=C.y<u?-2:12;return`<text x="${C.x}" y="${C.y+B}" text-anchor="${F}">${$}</text>`}).join(""),J=a.map(($,I)=>{const C=$/100*l,F=se(r,u,C,p[I]);return`${F.x},${F.y}`}).join(" "),Y=a.map(($,I)=>{const C=$/100*l,F=se(r,u,C,p[I]);return`<circle class="radar-point" cx="${F.x}" cy="${F.y}" r="4.5"></circle>`}).join(""),h=2*Math.PI*60,P=h-h*(t.durability/100);return{svg:`
            <svg viewBox="0 0 ${o} ${o}" role="img" aria-label="Growth radar">
                <defs>
                    <linearGradient id="ringGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#78e9dd"></stop>
                        <stop offset="100%" stop-color="#d8f85f"></stop>
                    </linearGradient>
                </defs>
                ${m.join("")}
                ${S}
                <polygon class="radar-polygon" points="${J}"></polygon>
                ${Y}
                ${x}
            </svg>
        `,durabilityOffset:P,ringCircumference:h,stats:t}}function Ua(e){const t=e.getSelectedPlayers();return t.length?`
        <div class="squad-table">
            ${t.map(a=>`
                <article class="squad-row" data-action="focus-player" data-player-id="${N(a.id)}">
                    <div>
                        <strong>${N(a.name)}</strong>
                        <span>${N(a.team)} · ${N(a.position)}</span>
                    </div>
                    <div class="squad-row__meta">
                        <span>OVR ${a.stats.ovr}</span>
                        <span>£${Number(a.price??0).toFixed(1)}m</span>
                    </div>
                </article>
            `).join("")}
        </div>
    `:'<div class="empty-state">No players selected. Build your squad in the Draft layer.</div>'}function ja(e,t="cyan"){return`<span class="pill pill--${t}">${N(e)}</span>`}function se(e,t,a,o){return{x:Number((e+Math.cos(o)*a).toFixed(1)),y:Number((t+Math.sin(o)*a).toFixed(1))}}function Z(e,t){try{const a=localStorage.getItem(e);return a?JSON.parse(a):t}catch{return t}}function Ha(){const e=localStorage.getItem(k.guestId);if(e)return e;const t=`guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,8)}`;return localStorage.setItem(k.guestId,t),t}function nt(e){const t=e instanceof Error?e.message:String(e||"");return{invalid_squad_composition:"The squad needs 2 goalkeepers, 5 defenders, 5 midfielders, and 3 forwards.",invalid_squad:"The squad exceeds the £200m budget or contains invalid player data.",team_limit_reached:"Choose no more than 3 players from the same club.",player_unavailable:"One or more players are no longer available. Refresh the player list and try again.",player_not_found:"A selected player could not be found. Refresh the player list and try again.",season_roster_locked:"Your season squad is already locked. Use transfers to make changes."}[t]||t||"The request could not be completed."}function q(e,t,a){return Math.min(a,Math.max(t,e))}function N(e){const t=document.createElement("div");return t.textContent=String(e??""),t.innerHTML}const Wa={"auth/email-already-in-use":"An account already uses this email. Sign in instead, or use password reset.","auth/invalid-email":"Enter a valid email address.","auth/invalid-credential":"The email or password is incorrect.","auth/user-disabled":"This account is disabled. Contact support for help.","auth/weak-password":"Choose a stronger password with at least 6 characters.","auth/too-many-requests":"Too many attempts. Wait a little while, then try again.","auth/network-request-failed":"Could not reach the sign-in service. Check your connection and try again.","auth/popup-closed-by-user":"The Google sign-in window was closed before sign-in finished.","auth/unauthorized-domain":"This website is not authorized for sign-in. Add this site's domain to Firebase Authentication > Settings > Authorized domains, then retry.","auth/operation-not-allowed":"This sign-in method is not enabled. Contact support.","auth/account-exists-with-different-credential":"This email already has an account with another sign-in method. Sign in with that method first."};function ge(e){return e&&typeof e=="object"&&typeof e.code=="string"?Wa[e.code]||"Sign-in could not be completed. Try again or contact support.":e instanceof Error&&e.message?e.message:"Sign-in could not be completed. Try again or contact support."}function d(e){return String(e??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;")}const Ya=["all","GK","DEF","MID","FW"];function Ka(e){const t=e.getActivePlayer(),a=e.getFilteredPlayers(),o=e.renderRadarPanel(t),r=e.state.transferOutId,u=e.getBudgetRemaining(),l=e.getSelectedPlayers(),c=!!e.state.rosterLock,f=e.canLockSeasonRoster(),p=r?a.filter(m=>m.id!==r&&!e.state.selectedIds.has(m.id)&&!m.draftedBy):a;return`
        <section class="route-grid route-grid--nexus">
            <article class="route-panel route-panel--wide">
                <div class="route-panel__head">
                    <div>
                        <p class="eyebrow">Draft layer</p>
                        <h2>${c?e.state.authenticated?"Season squad registered":"Local squad ready":"Build your season squad"}</h2>
                    </div>
                    <span class="panel-badge ${c?"panel-badge--alt":""}">${c?e.state.authenticated?"15 players locked":"15 players saved locally":e.state.authenticated?"Squad registration":"Local guest squad"}</span>
                </div>

                <div class="draft-controls">
                    <div class="draft-summary">
                        <span class="panel-caption">${c?`Season ${d(e.state.rosterLock.seasonKey)} · ${e.state.authenticated?"registration complete":"saved in this browser"}`:e.state.authenticated?"Season squad · 15 players":"Guest squad · saved in this browser"}</span>
                        <strong>${l.length}/15 players ${c?"registered":"selected"}</strong>
                        <span class="panel-caption">£${u.toFixed(1)}m of £${e.getSquadBudget().toFixed(1)}m remaining</span>
                    </div>
                    ${c?'<a class="action-btn" href="#lineup" data-route="lineup">Manage weekly formation & XI</a>':`<div class="roster-actions">
                            <button type="button" class="action-btn action-btn--ghost" data-action="auto-pick-squad" ${e.state.autoPicking||e.state.rosterLockSaving||e.state.loading||!e.state.players.length?"disabled":""}>${e.state.autoPicking?"Building squad...":e.state.autoPickUsed?"Generate a different squad":"Auto-pick 15 players"}</button>
                            <button type="button" class="action-btn" data-action="lock-season-roster" ${e.state.rosterLockSaving||e.state.autoPicking||!f?"disabled":""}>${e.state.rosterLockSaving?"Locking squad...":e.state.authenticated?"Confirm & lock season squad":"Lock local squad"}</button>
                        </div>`}
                </div>
                ${e.state.rosterActionError?`<p class="forum-error" role="alert">${d(e.state.rosterActionError)}</p>`:""}
                ${c?`<p class="panel-caption" role="status">Locked on ${d(new Date(e.state.rosterLock.confirmedAt).toLocaleDateString())}${e.state.authenticated?"":" in this browser"}. Transfers remain available here; formation and weekly picks are separate.</p>`:`<p class="panel-caption" role="status">${l.length<15?`Choose ${15-l.length} more player${l.length===14?"":"s"}, or use auto-pick.`:f?"Your 15-player squad is ready. Confirm to register it for the season.":"Check your position, club, and £200m limits before confirming."}</p>`}
                ${e.state.loading?'<p class="panel-caption" role="status">Loading the player list. The service may take a moment to wake.</p>':""}
                ${e.state.error?`<p class="panel-caption" role="alert">Draft data is unavailable: ${d(e.state.error)}. Saved squads are unchanged.</p>`:""}

                <div class="transfer-bar ${r?"is-active":""}">
                    <div>
                        <p class="eyebrow">Transfer market</p>
                            <strong>${r?"Choose a replacement player":"Manage your squad transfers"}</strong>
                            <span>${r?"The search and position filters show available replacements only.":`${e.state.game.freeTransfers} free transfer${e.state.game.freeTransfers===1?"":"s"} remaining · ${e.state.game.transferHits} transfer hit${e.state.game.transferHits===1?"":"s"}${e.state.authenticated?"":" · saved locally"}`}</span>
                    </div>
                    ${r?'<button type="button" class="action-btn action-btn--ghost" data-action="cancel-transfer">Cancel transfer</button>':""}
                </div>

                <div class="tool-row">
                    <input type="search" class="route-search" placeholder="${r?"Search available replacement players":"Search players, clubs, or traits"}" value="${d(e.state.query)}" data-action="search-players">
                    <div class="filter-row">
                        ${Ya.map(m=>`
                            <button type="button" class="filter-btn ${m===e.state.filter?"is-active":""}" data-action="set-filter" data-filter="${d(m)}">${d(m)}</button>
                        `).join("")}
                    </div>
                </div>

                <div class="nexus-layout">
                    <section class="nexus-column">
                        <div class="nexus-section-head">
                            <p class="eyebrow">Player cards</p>
                            <span class="panel-caption">${r?`${p.length} available replacements`:`${a.length} of ${e.state.players.length} EPL players`}</span>
                        </div>
                        <div class="card-grid">
                            ${r&&!p.length?'<p class="empty-state">No available replacement players match this search. Clear the search or choose another position.</p>':p.map(m=>e.renderPlayerCard(m,{active:m.id===t?.id,selected:e.state.selectedIds.has(m.id),locked:!!m.draftedBy&&m.draftedBy!==e.state.guestId,transferOut:m.id===r,transferTarget:!!r,canSelect:!c,canTransfer:c})).join("")}
                        </div>
                    </section>

                    <aside class="nexus-column nexus-column--aside">
                        <article class="route-panel route-panel--nested">
                            <div class="route-panel__head">
                                <div>
                                    <p class="eyebrow">Growth radar</p>
                                    <h2>Shot progression engine</h2>
                                </div>
                                <span class="panel-badge panel-badge--alt">${t?t.stats.tier:"Tier I"}</span>
                            </div>
                            <div class="radar-shell">
                                ${o.svg}
                                <div class="radar-ring">
                                    <svg viewBox="0 0 160 160" aria-hidden="true">
                                        <circle class="ring-base" cx="80" cy="80" r="60"></circle>
                                        <circle class="ring-fill" cx="80" cy="80" r="60" style="stroke-dasharray:${o.ringCircumference};stroke-dashoffset:${o.durabilityOffset}"></circle>
                                    </svg>
                                </div>
                            </div>
                            <div class="radar-stats">
                                ${Object.entries(o.stats).filter(([m])=>["ovr","pace","agility","shooting","durability","tactical"].includes(m)).map(([m,S])=>`
                                    <div class="radar-stat">
                                        <span>${d(m)}</span>
                                        <strong>${S}</strong>
                                    </div>
                                `).join("")}
                            </div>
                        </article>

                        <article class="route-panel route-panel--nested roster-state-card">
                            <p class="eyebrow">${c?"Season registration":"Your next step"}</p>
                            <h2>${c?"Squad is locked in":"Pick 15 for the season"}</h2>
                            <p class="panel-caption">${c?"Transfers are for replacing players. Formation, starters, and captain are selected separately for each gameweek.":"Auto-pick fills the required positions and respects the budget and club limits. Regenerate any time before locking."}</p>
                            ${c?'<a class="action-btn" href="#lineup" data-route="lineup">Go to Team Selection</a>':`<p class="panel-caption">${e.state.authenticated?"You can adjust your selections until you lock your season squad.":"Guest picks stay in this browser. Sign in above to use your separate account-backed squad."}</p>`}
                        </article>
                    </aside>
                </div>
            </article>
        </section>
    `}function za(e){const t=!e.state.authenticated;return`
        <section class="draft-stack" aria-labelledby="draftWorkspaceTitle">
            <header class="route-intro">
                <p class="eyebrow">${t?"Local guest draft":"Fantasy workspace"}</p>
                <h2 id="draftWorkspaceTitle">${t?e.state.rosterLock?"Your local season squad":"Build your season squad":e.state.rosterLock?"Your registered season squad":"Register your season squad"}</h2>
                <p>${t?"Draft, auto-pick, set your formation and lineup, and make transfers without signing in. This guest squad stays on this browser; signing in switches to your separate account-backed squad.":e.state.rosterLock?"Your 15 players are locked for the season. Make replacements through transfers; set formation, starters, and captain separately each gameweek.":"Choose or auto-pick 15 players, then confirm to lock your season squad. Formation and weekly starting XI are chosen separately."}</p>
            </header>
            ${Ka(e)}
        </section>
    `}const Ce=[{id:"banter-ground",label:"Banter Ground",short:"Banter",hint:"Quick takes, matchday energy, and the big calls.",icon:"◉"}];let z="";function ht(e){const t=Number.isSafeInteger(e.managerRank)?`#${e.managerRank}`:"Pending",a=Number.isFinite(e.weeklyPoints)?`${e.weeklyPoints} GW pts`:"GW score pending";return`${t} · ${a}`}function yt(e,t){return t.getCommunityLeaderboard().find(a=>a.id===e.authorId)||e}function he(e){return String(e||"Manager").trim().split(/\s+/).slice(0,2).map(t=>t.charAt(0)).join("").toUpperCase()||"M"}function Ja(e,t,a,o){e=yt(e,a);const r=e.authorName||"Manager";return`
        <article class="gdf-forum__reply ${!!(a.state.currentUserId&&e.authorId===a.state.currentUserId)?"gdf-forum__reply--self":"gdf-forum__reply--other"}"
            style="animation-delay:${Math.min(o,8)*25}ms">
            <span class="gdf-forum__avatar gdf-forum__avatar--small" aria-hidden="true">${d(he(r))}</span>
            <div class="gdf-forum__reply-body">
                <div class="gdf-forum__post-meta">
                    <strong>${d(r)}</strong>
                    <span>${d(ht(e))}</span>
                    <time>${d(new Date(e.createdAt).toLocaleString([],{dateStyle:"medium",timeStyle:"short"}))}</time>
                </div>
                <p>${d(e.text)}</p>
                <button type="button" class="gdf-forum__text-action" data-action="reply-to-author"
                    data-post-id="${d(t)}"
                    data-reply-id="${d(e.id||"")}"
                    data-author-name="${d(r)}">Reply to ${d(r)}</button>
            </div>
        </article>
    `}function Xa(e){return`
        <form class="gdf-forum__reply-composer" data-action="forum-reply-form" data-post-id="${d(e)}">
            <label class="visually-hidden" for="forum-reply-${d(e)}">Write a reply</label>
            <textarea id="forum-reply-${d(e)}" name="message" data-forum-message
                maxlength="500" rows="2" placeholder="Add to the conversation…" required></textarea>
            <div class="gdf-forum__composer-footer">
                <span class="gdf-forum__counter" aria-live="polite"><span data-forum-counter>0</span>/500</span>
                <button type="submit" class="gdf-forum__button gdf-forum__button--reply">Reply <span aria-hidden="true">↗</span></button>
            </div>
        </form>
    `}function Qa(e,t,a){e=yt(e,t);const o=t.state.forumExpandedPostIds.has(e.id),r=t.state.forumReplyLoadingIds?.has(e.id),u=t.state.forumReplies[e.id]||[],l=t.state.currentUserId,c=!!(l&&e.authorId===l),f=e.authorName||"Manager",p=Number(e.replyCount)||0,m=`${f} ${e.text}`.toLowerCase();return`
        <article class="gdf-forum__post ${c?"gdf-forum__post--self":"gdf-forum__post--other"}"
            style="animation-delay:${Math.min(a,8)*35}ms"
            data-forum-post data-search="${d(m)}">
            <div class="gdf-forum__post-head">
                <span class="gdf-forum__avatar" aria-hidden="true">${d(he(f))}</span>
                <div class="gdf-forum__author">
                    <strong>${d(f)}</strong>
                    <span>${d(ht(e))}</span>
                </div>
                <time>${d(new Date(e.createdAt).toLocaleString([],{dateStyle:"medium",timeStyle:"short"}))}</time>
            </div>
            <p class="gdf-forum__post-copy">${d(e.text)}</p>
            <div class="gdf-forum__post-actions">
                <button type="button" class="gdf-forum__text-action" data-action="forum-replies"
                    data-post-id="${d(e.id)}" aria-expanded="${o}">
                    <span aria-hidden="true">${o?"⌃":"↳"}</span>
                    ${o?"Close thread":"Open thread"}
                    <span class="gdf-forum__reply-count">${p}</span>
                </button>
                ${e.authorId&&e.authorId!==l?`
                    <button type="button" class="gdf-forum__text-action" data-action="challenge-manager"
                        data-user-id="${d(e.authorId)}" data-post-id="${d(e.id)}">
                        Challenge this manager <span aria-hidden="true">→</span>
                    </button>
                `:""}
            </div>
            ${o?`
                <div class="gdf-forum__thread" aria-label="Replies to ${d(f)}">
                    ${r?'<p class="gdf-forum__thread-state" role="status">Opening the touchline thread…</p>':u.length?u.map((S,x)=>Ja(S,e.id,t,x)).join(""):'<p class="gdf-forum__thread-state">No replies yet. Make the opening move.</p>'}
                    ${Xa(e.id)}
                </div>
            `:""}
        </article>
    `}function Va(){return`
        <svg class="gdf-forum__pitch" viewBox="0 0 280 170" fill="none" aria-hidden="true">
            <rect x="20" y="12" width="240" height="146" rx="6" />
            <path d="M140 12v146M20 51h34v68H20m240-68h-34v68h34" />
            <circle cx="140" cy="85" r="29" />
            <circle class="gdf-forum__pitch-dot" cx="140" cy="85" r="5" />
            <circle class="gdf-forum__pitch-dot" cx="85" cy="65" r="5" />
            <circle class="gdf-forum__pitch-dot" cx="196" cy="105" r="5" />
            <path class="gdf-forum__pitch-run" d="m91 67 40 15m15 3 43 17" />
        </svg>
    `}function bt(e){z=String(e||"").trim().toLowerCase();const t=[...document.querySelectorAll("[data-forum-post]")];let a=0;t.forEach(u=>{const l=u.dataset.search.includes(z);u.hidden=!l,l&&(a+=1)});const o=document.querySelector("[data-forum-result-count]");o&&(o.textContent=String(a));const r=document.querySelector("[data-forum-no-results]");r&&(r.hidden=t.length===0||a>0)}function st(e){const t=e.state.forumRoom,a=Ce.find(l=>l.id===t)||Ce[0],o=e.state.chat.filter(l=>l.room===t),r=z?o.filter(l=>`${l.authorName||"Manager"} ${l.text||""}`.toLowerCase().includes(z)):o,u=e.state.communityManagers.find(l=>l.id===e.state.currentUserId)||e.getCommunityLeaderboard().find(l=>l.id===e.state.currentUserId);return`
        <section class="gdf-forum" aria-labelledby="forumTitle">
            <header class="gdf-forum__hero gdf-forum__surface">
                <div class="gdf-forum__hero-copy">
                    <p class="gdf-forum__eyebrow"><span class="gdf-forum__signal" aria-hidden="true"></span> The touchline · manager community</p>
                    <h2 id="forumTitle">Say it with your chest.</h2>
                    <p>Every fixture has a story. Bring your read, back your picks, and let the room answer.</p>
                    <div class="gdf-forum__hero-tags">
                        <span>One room · all managers</span>
                        <span>One gameweek at a time</span>
                        <span>All managers welcome</span>
                    </div>
                </div>
                <div class="gdf-forum__graphic" aria-hidden="true">
                    ${Va()}
                    <span class="gdf-forum__graphic-label">READ THE GAME</span>
                </div>
                <div class="gdf-forum__hero-stamp" aria-hidden="true"><span>G</span><small>GD<br>FANTASY</small></div>
            </header>

            <div class="gdf-forum__layout">
                <main class="gdf-forum__main">
                    <section class="gdf-forum__surface gdf-forum__room" aria-label="Forum room">
                        <div class="gdf-forum__section-head">
                            <div>
                                <p class="gdf-forum__eyebrow">Choose your stand</p>
                                <h3>Find your room</h3>
                            </div>
                            <span class="gdf-forum__gameweek">${d(e.state.leaderboardGameweekName||"Gameweek in play")}</span>
                        </div>
                        <div class="gdf-forum__rooms" role="tablist" aria-label="Forum room">
                            ${Ce.map(l=>{const c=l.id===t;return`
                                    <button type="button" class="gdf-forum__room-tab ${c?"is-active":""}"
                                        role="tab" aria-selected="${c}" tabindex="${c?"0":"-1"}"
                                        data-action="set-room" data-room="${d(l.id)}">
                                        <span class="gdf-forum__room-icon" aria-hidden="true">${d(l.icon)}</span>
                                        <span><strong>${d(l.short)}</strong><small>${d(l.hint)}</small></span>
                                    </button>
                                `}).join("")}
                        </div>
                    </section>

                    <section class="gdf-forum__surface gdf-forum__conversation" aria-labelledby="activeRoomTitle">
                        <div class="gdf-forum__section-head gdf-forum__conversation-head">
                            <div>
                                <p class="gdf-forum__eyebrow">You’re in</p>
                                <h3 id="activeRoomTitle">${d(a.label)}</h3>
                                <p class="gdf-forum__room-hint">${d(a.hint)}</p>
                            </div>
                            <label class="gdf-forum__search">
                                <span class="visually-hidden">Search posts in this room</span>
                                <span aria-hidden="true">⌕</span>
                                <input type="search" data-action="forum-search" value="${d(z)}"
                                    maxlength="80" placeholder="Find a take…" autocomplete="off">
                                <button type="button" data-action="clear-forum-search" aria-label="Clear search" ${z?"":"hidden"}>×</button>
                            </label>
                        </div>

                        ${e.state.forumError?`<p class="gdf-forum__error" role="alert">${d(e.state.forumError)}</p>`:""}

                        <form class="gdf-forum__composer" data-action="forum-form">
                            <div class="gdf-forum__composer-top">
                                <span class="gdf-forum__avatar gdf-forum__avatar--composer" aria-hidden="true">${d(he(u?.displayName||u?.name||"GDF"))}</span>
                                <div><strong>Drop your matchday read</strong><span>Good calls age well. Get yours on the board.</span></div>
                            </div>
                            <label class="visually-hidden" for="forum-new-post">Write a forum post</label>
                            <textarea id="forum-new-post" name="message" data-forum-message maxlength="500" rows="3"
                                placeholder="What are you seeing that the rest of the room might be missing?" required></textarea>
                            <div class="gdf-forum__composer-footer">
                                <span class="gdf-forum__counter"><span data-forum-counter>0</span>/500 characters</span>
                                <button type="submit" class="gdf-forum__button">Post your take <span aria-hidden="true">↗</span></button>
                            </div>
                        </form>

                        <div class="gdf-forum__feed-head">
                            <h4>On the touchline <span class="gdf-forum__feed-count" data-forum-result-count>${r.length}</span></h4>
                            <span>${o.length?"Fresh from the room":"The first word is yours"}</span>
                        </div>
                        <div class="gdf-forum__feed" aria-live="polite" aria-busy="${!!e.state.forumLoading}">
                            ${e.state.forumLoading&&!r.length?'<p class="gdf-forum__thread-state" role="status">Getting the room ready…</p>':r.length?r.map((l,c)=>Qa(l,e,c)).join(""):z?"":'<div class="gdf-forum__empty"><span aria-hidden="true">✳</span><strong>Quiet before kickoff.</strong><p>Start the first thread and set the tone for this room.</p></div>'}
                        </div>
                        <div class="gdf-forum__empty gdf-forum__empty--search" data-forum-no-results ${!z||r.length?"hidden":""}>
                            <span aria-hidden="true">⌕</span><strong>No matching takes.</strong><p>Try another name or phrase.</p>
                        </div>
                    </section>
                </main>

                <aside class="gdf-forum__aside">
                    <section class="gdf-forum__surface gdf-forum__aside-card">
                        <p class="gdf-forum__eyebrow">Matchday rhythm</p>
                        <h3>Bring the take.<br>Respect the game.</h3>
                        <ul class="gdf-forum__guidelines">
                            <li><span>01</span><p>Back your call with the football, not the noise.</p></li>
                            <li><span>02</span><p>Reply to the manager, not just the scoreline.</p></li>
                            <li><span>03</span><p>Good rivalry keeps the room better for everyone.</p></li>
                        </ul>
                        <div class="gdf-forum__room-note"><span aria-hidden="true">${d(a.icon)}</span><p><strong>${d(a.label)}</strong><br>${d(a.hint)}</p></div>
                    </section>
                    <section class="gdf-forum__surface gdf-forum__aside-card gdf-forum__standings">
                        <p class="gdf-forum__eyebrow">The table talks</p>
                        <h3>Rank & gameweek form</h3>
                        <p>Standings use confirmed starting XIs and official FPL points, with captain points doubled. Bench substitutions are not included.</p>
                        ${e.state.leaderboardError?`<p class="gdf-forum__error" role="alert">Standings could not be loaded: ${d(e.state.leaderboardError)}</p>`:'<a href="#leaderboard" class="gdf-forum__standings-link">View the league table <span aria-hidden="true">→</span></a>'}
                    </section>
                    <section class="gdf-forum__surface gdf-forum__aside-card" aria-labelledby="gdfManagersTitle">
                        <p class="gdf-forum__eyebrow">In the community</p>
                        <h3 id="gdfManagersTitle">Registered managers</h3>
                        ${e.state.communityManagersError?`<p class="gdf-forum__error" role="alert">Manager list unavailable: ${d(e.state.communityManagersError)}</p>`:`<ul class="gdf-forum__manager-list">${e.state.communityManagers.map(l=>`
                                <li><span class="gdf-forum__avatar gdf-forum__avatar--small" aria-hidden="true">${d(he(l.displayName))}</span>
                                    <span>${d(l.displayName)}${l.id===e.state.currentUserId?" · You":""}</span></li>
                            `).join("")||"<li>No registered managers found.</li>"}</ul>`}
                    </section>
                </aside>
            </div>
        </section>
    `}function Za(e){const t=e.state.wallet,o=Object.prototype.hasOwnProperty.call(t,"coins")&&Number.isFinite(Number(t.coins))&&Number(t.coins)>=0?new Intl.NumberFormat(void 0,{maximumFractionDigits:2}).format(Number(t.coins)):"—",r=Number.isSafeInteger(Number(t.fundedCoins))&&Number(t.fundedCoins)>=0?Number(t.fundedCoins):0,u=Number.isSafeInteger(Number(t.availableEarningsMinor))&&Number(t.availableEarningsMinor)>=0?(Number(t.availableEarningsMinor)/100).toFixed(2):"0.00",l=t.conversionPreview,c=l?.available?`Funded balance: ${r.toLocaleString()} credits · ${l.usdtAmount} USDT available for conversion.`:"Funded balance is unavailable for conversion.",f=e.state.authenticated&&r>=Number(l?.minimumWithdrawalCredits||1e3)&&!e.state.walletConverting,p=e.state.currentUserId||e.state.guestId;return`
        <section class="route-grid route-grid--profile">
            <article class="route-panel route-panel--wide">
                <div class="route-panel__head">
                    <div>
                        <p class="eyebrow">Manager profile</p>
                        <h2>Identity & account</h2>
                    </div>
                    <span class="panel-badge">Your settings</span>
                </div>

                <div class="profile-hero">
                    <div class="profile-avatar profile-avatar--large">${d(e.state.account.displayName.slice(0,2).toUpperCase())}</div>
                    <div>
                        <div class="profile-state">Fantasy manager</div>
                        <h3>${d(e.state.account.displayName)}</h3>
                        <p>Account ID · ${d(p)}</p>
                    </div>
                </div>

                <form class="profile-editor" data-action="profile-save">
                    <label><span>Display name</span><input name="displayName" type="text" value="${d(e.state.account.displayName)}" maxlength="48" required></label>
                    <label><span>Profile note</span><textarea name="bio" maxlength="180" placeholder="A short line for your fantasy profile">${d(e.state.account.bio)}</textarea></label>
                    <label><span>Payout network</span>
                        <select name="payoutNetwork">
                            <option value="" ${e.state.account.payoutNetwork?"":"selected"}>Choose a network</option>
                            <option value="bnb-smart-chain-bep20-usdt" ${e.state.account.payoutNetwork==="bnb-smart-chain-bep20-usdt"?"selected":""}>BNB Smart Chain · BEP-20 USDT</option>
                        </select>
                    </label>
                    <label><span>Payout wallet address</span>
                        <input name="payoutAddress" type="text" inputmode="text" autocomplete="off"
                            value="${d(e.state.account.payoutAddress)}" maxlength="42"
                            pattern="0x[a-fA-F0-9]{40}" placeholder="0x…" aria-describedby="walletAddressHelp">
                    </label>
                    <p id="walletAddressHelp" class="panel-caption">Use an address on the selected network. Never share your recovery phrase or private key.</p>
                    ${e.state.profileError?`<p class="forum-error" role="alert">${d(e.state.profileError)}</p>`:""}
                    ${e.state.progressionError?`<p class="forum-error" role="alert">Progress could not be synced: ${d(e.state.progressionError)}</p>`:""}
                    ${e.state.profileSaved?'<p class="profile-save-status" role="status">Profile saved.</p>':""}
                    <button type="submit" class="action-btn" ${!e.state.authenticated||e.state.profileSaving?"disabled":""}>
                        ${e.state.profileSaving?"Saving…":e.state.authenticated?"Save profile":"Sign in to save"}
                    </button>
                </form>
                ${e.state.authenticated?"":'<p class="panel-caption">Sign in to save your profile and wallet address to your account.</p>'}

                <div class="metric-grid metric-grid--profile">
                    <div><span>Progression</span><strong>${e.getProgressionLabel()}</strong></div>
                    <div><span>Stars</span><strong>${"★".repeat(Math.ceil(e.getProgressionPercent()/10))}${"☆".repeat(10-Math.ceil(e.getProgressionPercent()/10))}</strong></div>
                    <div><span>Account</span><strong>Active</strong></div>
                </div>
            </article>

            <aside class="claimed-earnings" aria-labelledby="claimedRevenueTitle">
                <div>
                    <p class="eyebrow">Goal Diggers wallet</p>
                    <h2 id="claimedRevenueTitle">Coins</h2>
                </div>
                ${e.state.walletError?`<p class="forum-error" role="alert">${d(e.state.walletError)}</p>`:""}
                <div class="claimed-balance">
                    <span class="claimed-balance__label">Coin balance</span>
                    <strong class="claimed-balance__value" data-value="${d(o)}" data-visible="false" data-coin-balance>••••</strong>
                    <button type="button" class="claimed-balance__toggle" data-action="reveal-wallet-balance"
                        aria-label="Reveal coin balance">Reveal</button>
                </div>
                <p class="panel-caption">Available earnings: $${d(u)} USD</p>
                <p class="panel-caption">${d(c)}</p>
                ${e.state.walletConversionError?`<p class="forum-error" role="alert">${d(e.state.walletConversionError)}</p>`:""}
                ${e.state.walletConversionMessage?`<p class="profile-save-status" role="status">${d(e.state.walletConversionMessage)}</p>`:""}
                <button type="button" class="action-btn" data-action="convert-funded-coins"
                    ${f?"":"disabled"}>
                    ${e.state.walletConverting?"Converting…":"Convert funded coins"}
                </button>
            </aside>
        </section>
    `}const er=[{route:"challenge",title:"Head to Head",hint:"Take on a rival in a direct gameweek matchup.",icon:'<path d="M7 4H4v3"/><path d="M4 7a8 8 0 1 1-.4 5"/><path d="M17 20h3v-3"/><path d="M20 17a8 8 0 0 1 .4-5"/><path d="M9 10h6M9 14h6"/>'},{route:"draft",title:"Fantasy Draft",hint:"Explore players, build your squad, and make transfers.",icon:'<path d="M12 3 4.5 7v10L12 21l7.5-4V7L12 3Z"/><path d="m4.5 7 7.5 4 7.5-4M12 11v10"/><path d="m8 5 7.5 4"/>'},{route:"lineup",title:"Formation & Team Selection",hint:"Set your formation, starting XI, and captain.",icon:'<path d="M4 4h16v16H4z"/><path d="M4 9h16M4 15h16M9 4v5m6-5v5M9 15v5m6-5v5"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/>'},{route:"forum",title:"Forums",hint:"Join match threads and talk with other managers.",icon:'<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9h8M8 12h5"/>'},{route:"leaderboard",title:"Leaderboard",hint:"See the table and weekly manager movement.",icon:'<path d="M5 20V10h4v10M10 20V4h4v16M15 20v-8h4v8"/><path d="M3 20h18"/>'},{route:"history",title:"FPL History",hint:"Browse archived official player points from completed gameweeks.",icon:'<path d="M3 12a9 9 0 1 0 2.64-6.36L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>'},{route:"profile",title:"Account & Trust",hint:"Manage your profile, identity, and wallet settings.",icon:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/><path d="m17 14 1.5 1.5L21 13"/>'}];function ot(e){const t=!!e.state.rosterLock,a=e.getSelectedPlayers().length,o=Math.round(a/15*100);return`
        <section class="fantasy-hub" aria-labelledby="gameSpacesTitle">
            <div class="fantasy-hub__intro">
                <div>
                    <p class="eyebrow">Matchday hub · your season, your call</p>
                    <h2 id="gameSpacesTitle">The next 90 starts here.</h2>
                    <p>Build your squad, shape your team, and make every decision count.</p>
                </div>
                <a class="action-btn" href="#draft" data-route="draft">${t?"Manage your squad":"Enter the squad builder"} <span aria-hidden="true">↗</span></a>
            </div>
            <div class="hub-dashboard">
                <section class="hub-dashboard__spaces" aria-label="Game spaces">
                    <div class="nexus-section-head">
                        <div>
                            <p class="eyebrow">Your game spaces</p>
                            <h3>Choose your next move</h3>
                        </div>
                        <span class="panel-caption">Season 2026/27</span>
                    </div>
                    <div class="fantasy-hub__grid">
                        ${er.map(({route:r,title:u,hint:l,icon:c},f)=>`
                            <a class="hub-card ${r==="draft"?"hub-card--featured":""}" href="#${r}" data-route="${r}">
                                <span class="hub-card__index">0${f+1} <span aria-hidden="true">/</span> GAME SPACE</span>
                                <svg class="hub-card__icon ${r==="draft"&&t?"hub-card__icon--complete":""}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${r==="draft"&&t?'<path d="M5 12.5 9.5 17 19 7.5"/><circle cx="12" cy="12" r="9"/>':c}</svg>
                                <strong>${d(u)}</strong>
                                <em>${d(r==="draft"&&t?"Season squad registered. Manage transfers.":l)}</em>
                                <span class="hub-card__open">${r==="draft"&&t?"Manage squad":"Open space"} <span aria-hidden="true">↗</span></span>
                            </a>
                        `).join("")}
                    </div>
                </section>
                <aside class="hub-dashboard__aside" aria-label="Season status">
                    <article class="hub-status-card">
                        <div class="hub-status-card__head">
                            <div>
                                <p class="eyebrow">Season dossier</p>
                                <h3>${t?"Squad locked in":"Build your 15"}</h3>
                            </div>
                            <span class="hub-status-card__signal" aria-label="Season squad status"></span>
                        </div>
                        <div class="hub-status-card__count">
                            <strong>${String(a).padStart(2,"0")}</strong>
                            <span>/ 15 players</span>
                        </div>
                        <div class="progress-track" role="progressbar" aria-label="Season squad progress" aria-valuemin="0" aria-valuemax="15" aria-valuenow="${a}">
                            <span class="progress-track__fill" style="width:${o}%"></span>
                        </div>
                        <div class="hub-status-card__budget">
                            <span>Budget remaining</span>
                            <strong>£${e.getBudgetRemaining().toFixed(1)}m</strong>
                        </div>
                        <a class="hub-status-card__action" href="#${t?"lineup":"draft"}" data-route="${t?"lineup":"draft"}">
                            ${t?"Set your weekly XI":"Continue your draft"} <span aria-hidden="true">→</span>
                        </a>
                    </article>
                    <article class="hub-status-card hub-status-card--tier">
                        <p class="eyebrow">Manager profile</p>
                        <strong>${d(e.getProgressionLabel())}</strong>
                        <span>${e.getProgressionPercent()}% to your next tier</span>
                        <div class="progress-track" role="progressbar" aria-label="Manager progression" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${e.getProgressionPercent()}">
                            <span class="progress-track__fill" style="width:${e.getProgressionPercent()}%"></span>
                        </div>
                        <a class="hub-status-card__action" href="#profile" data-route="profile">View account <span aria-hidden="true">→</span></a>
                    </article>
                </aside>
            </div>
        </section>
    `}function it(e,t){const a=t?e.challengerName:e.targetName||"Manager",o=e.score,r=o?o.challengerPoints===null||o.targetPoints===null?`${o.gameweekName}: waiting for both confirmed scores`:`${o.gameweekName}: ${o.challengerPoints} – ${o.targetPoints} · ${o.result==="live"?"Live":o.result==="draw"?"Draw":o.result===(t?"lost":"won")?"You won":"You lost"}`:e.scoreStatus==="lineup_snapshot_unavailable"?"Result unavailable for this older challenge.":e.scoreStatus?"Official result is temporarily unavailable.":"",u=t&&e.status==="pending"?`<div class="challenge-card__actions">
                <button type="button" class="action-btn" data-action="respond-to-challenge"
                    data-challenge-id="${d(e.id)}" data-decision="accepted">Accept</button>
                <button type="button" class="action-btn action-btn--ghost" data-action="respond-to-challenge"
                    data-challenge-id="${d(e.id)}" data-decision="declined">Decline</button>
           </div>`:"";return`
        <article class="challenge-card">
            <div>
                <strong>${d(a||"Manager")}</strong>
                <span>${d(e.status||"pending")} · ${d(new Date(e.createdAt).toLocaleDateString())}</span>
                ${r?`<span>${d(r)}</span>`:""}
            </div>
            ${u}
        </article>
    `}function lt({title:e,period:t,rankings:a,pointsLabel:o,pointsFor:r,entryCountLabel:u,emptyMessage:l,error:c}){const f=a?.length?`<div class="table-board">
                ${a.map(m=>`
                    <div class="table-row">
                        <span class="table-row__rank">#${Number(m.managerRank)}</span>
                        <span class="table-row__player">
                            <strong>${d(m.name||"Manager")}</strong>
                            <span>${d(u(m))}</span>
                        </span>
                        <span class="table-row__meta"><strong>${Number(r(m))} ${d(o)}</strong></span>
                    </div>
                `).join("")}
           </div>`:`<p class="forum-empty">${d(l)}</p>`,p=c?`<p class="forum-error" role="alert">Standings could not be loaded: ${d(c)}</p>`:a?f:'<p class="forum-empty" role="status">Loading official standings…</p>';return`
        <section class="route-panel">
            <div class="route-panel__head">
                <div>
                    <p class="eyebrow">Competition lobby</p>
                    <h2>${d(e)}</h2>
                </div>
                ${a?`<span class="panel-badge">${a.length} managers</span>`:""}
            </div>
            ${t?`<p class="challenge-stage__copy">${d(t)}</p>`:""}
            ${p}
        </section>
    `}function tr(e){const{incoming:t,outgoing:a}=e.state.challengeRequests,{weekly:o,monthly:r}=e.state.challengeStandings||{},u=e.state.challengeStandingsError||"";return`
        <section class="challenge-stage">
            <div class="route-panel challenge-stage__intro">
                <p class="eyebrow">Head to head</p>
                <h2>Manager Challenges</h2>
                <p class="challenge-stage__copy">Challenge opponents directly, manage your incoming notifications, and hop into the weekly or monthly lobbies without leaving the matchday flow.</p>
                ${e.state.challengeError?`<p class="forum-error" role="alert">${d(e.state.challengeError)}</p>`:""}
            </div>

            <div class="route-stack">
                ${lt({title:"Weekly challenge",period:o?`${o.gameweekName} · ${o.isFinal?"Final standings":"Live standings"} · Confirmed manager lineups`:"",rankings:o?.rankings,pointsLabel:"points",pointsFor:l=>l.weeklyPoints,entryCountLabel:()=>"This gameweek",emptyMessage:"No confirmed manager lineups have scored in this gameweek yet.",error:u})}
                ${lt({title:"Monthly challenge",period:r?`${r.periodLabel} · ${r.gameweeks.length} scored gameweeks · Confirmed manager lineups`:"",rankings:r?.rankings,pointsLabel:"points",pointsFor:l=>l.totalPoints,entryCountLabel:l=>`${l.gameweeksPlayed} gameweeks scored`,emptyMessage:"No archived manager scores are recorded for this calendar month yet.",error:u})}
            </div>

            <div class="route-stack">
                <section class="route-panel">
                    <div class="route-panel__head"><div><p class="eyebrow">Your inbox</p><h2>Incoming challenge messages</h2></div><span class="panel-badge">${t.length}</span></div>
                    <div class="challenge-list">
                        ${t.length?t.map(l=>it(l,!0)).join(""):'<p class="forum-empty">No incoming challenges.</p>'}
                    </div>
                </section>
                <section class="route-panel">
                    <div class="route-panel__head"><div><p class="eyebrow">Sent by you</p><h2>Outgoing</h2></div><span class="panel-badge">${a.length}</span></div>
                    <div class="challenge-list">
                        ${a.length?a.map(l=>it(l,!1)).join(""):'<p class="forum-empty">No outgoing challenges.</p>'}
                    </div>
                </section>
            </div>
        </section>
    `}function ar(e){const t=e.getCommunityLeaderboard(100);if(!t.length)return`
            <section class="route-grid route-grid--leaderboard">
                <article class="route-panel route-panel--wide">
                    <div class="route-panel__head">
                        <div>
                            <p class="eyebrow">Platform table</p>
                            <h2>Top 100 managers</h2>
                        </div>
                        <span class="panel-badge">${d(e.state.leaderboardGameweekName||"Gameweek")}</span>
                    </div>
                    ${e.state.leaderboardError?`<div class="empty-state" role="alert">Manager standings could not be loaded: ${d(e.state.leaderboardError)}</div>`:'<div class="empty-state">No confirmed lineups have scored for this gameweek yet.</div>'}
                </article>
            </section>
        `;const a=t.find(o=>o.id===e.state.communityUserId)||t[0];return`
        <section class="route-grid route-grid--leaderboard">
            <article class="route-panel route-panel--wide">
                <div class="route-panel__head">
                    <div>
                        <p class="eyebrow">Platform table</p>
                        <h2>Top 100 managers</h2>
                    </div>
                    <span class="panel-badge">${d(e.state.leaderboardGameweekName||"Gameweek")}</span>
                </div>
                <p class="panel-caption">Score is the confirmed starting XI from official FPL gameweek points, with the captain counted twice. Bench substitutions are not included.</p>

                <div class="table-board">
                    ${t.map((o,r)=>`
                        <button type="button" class="table-row ${o.id===a?.id?"is-selected":""}" data-action="focus-community-user" data-user-id="${d(o.id)}">
                            <span class="table-row__rank">#${r+1}</span>
                            <span class="table-row__player">
                                <strong>${d(o.name)}</strong>
                                <span>${o.weeklyPoints} gameweek points</span>
                            </span>
                            <span class="table-row__meta">
                                <span>${o.points} total</span>
                                <span>${"★".repeat(o.stars)}${"☆".repeat(10-o.stars)}</span>
                            </span>
                        </button>
                    `).join("")}
                </div>
            </article>

            <aside class="route-stack">
                <article class="route-panel">
                    <div class="route-panel__head">
                        <div>
                            <p class="eyebrow">Manager highlight</p>
                            <h2>Selected manager</h2>
                        </div>
                    </div>
                    <div class="summary-card">
                        <div class="summary-card__avatar">${d(a.name.slice(0,2).toUpperCase())}</div>
                        <div><strong>${d(a.name)}</strong><span>Ranked manager</span></div>
                    </div>
                    <div class="metric-grid">
                        <div><span>Global points</span><strong>${a.points}</strong></div>
                        <div><span>This week</span><strong>${a.weeklyPoints}</strong></div>
                        <div><span>Progress</span><strong>${a.stars}/10</strong></div>
                    </div>
                </article>
            </aside>
        </section>
    `}const rr=["3-4-3","3-5-2","4-3-3","4-4-2","4-5-1","5-2-3","5-3-2","5-4-1"];function nr(e){const t=e.getStartingPlayers(),a=e.getSelectedPlayers(),o=!!e.state.rosterLock,r=e.getLineupConfirmation(),u=e.canConfirmLineup(),l=r?`Confirmed${e.state.authenticated?"":" on this browser"} · ${new Date(r).toLocaleString()}`:e.state.gameweekPick?"Squad or lineup changed · confirm again":"Not yet confirmed";return`
        <section class="lineup-workspace" aria-labelledby="lineupTitle">
            <header class="route-intro">
                <p class="eyebrow">Team selection</p>
                <h2 id="lineupTitle">Formation & starting XI</h2>
                <p>${e.state.authenticated?"Your season squad is separate. Choose a formation, 11 starters, and a captain, then confirm to save all three for this gameweek. If you change them later, confirm again.":"Choose a formation, 11 starters, and a captain, then save the gameweek pick in this browser. Signing in switches to your separate account-backed squad; guest picks are not automatically transferred."}</p>
            </header>

            <article class="route-panel lineup-panel">
                <div class="route-panel__head">
                    <div>
                        <p class="eyebrow">${o?"Weekly team selection":"Season registration"}</p>
                        <h2>${a.length}/15 squad · ${t.length}/11 starting</h2>
                    </div>
                    <a class="action-btn action-btn--ghost" href="#draft" data-route="draft">${o?"Manage transfers":"Build season squad"}</a>
                </div>

                ${e.state.error?`<p class="panel-caption" role="alert">Squad data is unavailable: ${d(e.state.error)}.</p>`:""}
                ${o?`
                <div class="draft-summary lineup-budget">
                    <span class="panel-caption">£${e.getBudgetRemaining().toFixed(1)}m of £${e.getSquadBudget().toFixed(1)}m remaining</span>
                    <span class="panel-caption" role="status">Current formation: <strong>${d(e.state.game.formation)}</strong>. The pitch preview updates when you choose a new shape.</span>
                    <div class="filter-row" aria-label="Starting formation">
                        ${rr.map(c=>`<button type="button" class="filter-btn ${c===e.state.game.formation?"is-active":""}" data-action="set-formation" data-formation="${c}" aria-pressed="${c===e.state.game.formation}">${c}</button>`).join("")}
                    </div>
                </div>

                <div class="pitch-board">
                    ${e.renderPitchBoard(e)}
                </div>
                <section class="starting-selection" aria-labelledby="startingSelectionTitle">
                    <div class="nexus-section-head">
                        <div>
                            <p class="eyebrow">Weekly gameweek pick</p>
                            <h3 id="startingSelectionTitle">Choose your starting XI</h3>
                        </div>
                        <span class="panel-caption">${t.length}/11 selected · remaining players stay on the bench</span>
                    </div>
                    ${e.state.lineupSelectionError?`<p class="forum-error" role="alert">${d(e.state.lineupSelectionError)}</p>`:""}
                    <div class="starting-selection__players">
                        ${a.map(c=>{const f=t.some(p=>p.id===c.id);return`
                                <div class="starting-selection__player ${f?"is-starting":""}">
                                    <span class="starting-selection__identity">
                                        <strong>${d(c.name)}</strong>
                                        <span>${d(c.position)} · ${d(c.team)}</span>
                                    </span>
                                    <span class="panel-badge">${f?"Starting":"Bench"}</span>
                                    <button type="button" class="action-btn action-btn--ghost"
                                        data-action="toggle-starting-player" data-player-id="${d(c.id)}"
                                        aria-pressed="${f}">
                                        ${f?"Move to bench":"Add to starting XI"}
                                    </button>
                                </div>
                            `}).join("")}
                    </div>
                </section>
                <div class="captain-list">
                    ${t.length?t.map(c=>`<button type="button" class="captain-chip ${e.state.game.captainId===c.id?"is-active":""}" data-action="set-captain" data-player-id="${d(c.id)}">${e.state.game.captainId===c.id?"C":"Set C"} · ${d(c.name)}</button>`).join(""):'<span class="panel-caption">Build a squad to choose your starting XI and captain.</span>'}
                </div>
                <p class="panel-caption" role="status">
                    ${a.length<15?`Draft ${15-a.length} more player${15-a.length===1?"":"s"} to complete your squad.`:t.length<11?`Choose ${11-t.length} more starter${11-t.length===1?"":"s"} for this formation.`:u?"Your squad and starting XI are ready to confirm for this gameweek.":"Choose your captain from the starting XI."}
                </p>
                <p class="panel-caption" role="status">${d(l)}</p>
                <button type="button" class="action-btn lineup-confirm" data-action="confirm-lineup" ${e.state.lineupSaving||!u?"disabled":""}>${e.state.lineupSaving?"Saving gameweek pick...":e.state.authenticated?"Confirm gameweek pick":"Save gameweek pick on this device"}</button>
                `:`
                    <div class="roster-lock-required" role="status">
                        <strong>Register your 15-player season squad first.</strong>
                        <span>Once it is locked, formation, starting players, and captain are managed here for each gameweek.</span>
                        <a class="action-btn" href="#draft" data-route="draft">Go to season squad</a>
                    </div>
                `}
            </article>
        </section>
    `}function sr(e){const{archiveGameweeks:t,archiveSelectedGameweek:a,archiveScores:o,archiveManagers:r=[],archiveManagerError:u="",archiveError:l,archiveLoading:c}=e.state,f=t.find(m=>m.gameweek===a),p=[...o].sort((m,S)=>S.totalPoints-m.totalPoints||m.fplPlayerId-S.fplPlayerId);return`
        <section class="route-grid route-grid--leaderboard">
            <article class="route-panel route-panel--wide">
                <div class="route-panel__head">
                    <div>
                        <p class="eyebrow">Official FPL archive</p>
                        <h2>Completed gameweek scores</h2>
                    </div>
                    ${f?`<span class="panel-badge">${d(f.gameweekName)}</span>`:""}
                </div>
                <p class="panel-caption">Manager scores use the confirmed starting XI saved for that numbered gameweek, with the captain counted twice. Cumulative points include only gameweeks with a complete saved lineup and official score archive.</p>
                ${t.length?`
                    <div class="history-gameweeks" aria-label="Choose a gameweek">
                        ${t.map(m=>`
                            <button type="button"
                                class="panel-badge history-gameweek ${m.gameweek===a?"is-selected":""}"
                                data-action="select-history-gameweek"
                                data-gameweek="${m.gameweek}"
                                aria-pressed="${m.gameweek===a}">
                                ${d(m.gameweekName)} <span>${m.playerCount} players</span>
                            </button>
                        `).join("")}
                    </div>
                `:""}
                ${c?'<div class="empty-state" role="status">Loading official scores...</div>':""}
                ${l?`<div class="empty-state" role="alert">History could not be loaded: ${d(l)}</div>`:""}
                ${!c&&!l&&!t.length?'<div class="empty-state">No completed gameweek scores are archived yet.</div>':""}
                ${!c&&!l&&p.length?`
                    <div class="table-board">
                        ${p.map((m,S)=>`
                            <div class="table-row">
                                <span class="table-row__rank">#${S+1}</span>
                                <span class="table-row__player">
                                    <strong>FPL player ${m.fplPlayerId}</strong>
                                    <span>Official gameweek points</span>
                                </span>
                                <span class="table-row__meta"><strong>${m.totalPoints}</strong></span>
                            </div>
                        `).join("")}
                    </div>
                `:""}
                <div class="route-panel__head history-manager-heading">
                    <div>
                        <p class="eyebrow">Manager performance</p>
                        <h2>${f?d(f.gameweekName):"Gameweek standings"}</h2>
                    </div>
                    ${r.length?`<span class="panel-badge">${r.length} managers</span>`:""}
                </div>
                ${u?`<div class="empty-state" role="alert">Manager performance could not be loaded: ${d(u)}</div>`:""}
                ${!c&&!u&&r.length?`
                    <div class="table-board">
                        ${[...r].sort((m,S)=>m.managerRank-S.managerRank||S.weeklyPoints-m.weeklyPoints).map(m=>`
                                <div class="table-row ${m.userId===e.state.currentUserId?"is-selected":""}">
                                    <span class="table-row__rank">#${m.managerRank}</span>
                                    <span class="table-row__player">
                                        <strong>${d(m.name||"Manager")}</strong>
                                        <span>${m.weeklyPoints} points this week</span>
                                    </span>
                                    <span class="table-row__meta"><strong>${m.cumulativePoints} cumulative</strong></span>
                                </div>
                            `).join("")}
                    </div>
                `:""}
                ${!c&&!u&&!r.length?'<div class="empty-state">No manager scores are available for this gameweek.</div>':""}
            </article>
        </section>
    `}const Oe={fantasy:ot,"fantasy-hub":ot,leaderboard:ar,history:sr,challenge:tr,draft:za,lineup:nr,community:st,forum:st,profile:Za},or=[["fantasy","Game home",'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V10Z"/>'],["draft","Draft",'<path d="M12 3 4.5 7v10L12 21l7.5-4V7L12 3Z"/><path d="m4.5 7 7.5 4 7.5-4M12 11v10"/>'],["lineup","Lineup",'<path d="M4 4h16v16H4z"/><path d="M4 9h16M4 15h16M9 4v5m6-5v5m-6 6v6m6-6v6"/>'],["challenge","Challenges",'<path d="M7 4H4v3"/><path d="M4 7a8 8 0 1 1-.4 5"/><path d="M17 20h3v-3"/><path d="M20 17a8 8 0 0 1 .4-5"/>'],["forum","Forum",'<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9h8M8 12h5"/>'],["leaderboard","League",'<path d="M5 20V10h4v10M10 20V4h4v16M15 20v-8h4v8"/><path d="M3 20h18"/>'],["profile","Account",'<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>']],y=Pa(),ir=document.getElementById("firestormApp");ir.innerHTML=`
    <div class="firestorm-app">
        <header id="firestormTopbar" class="firestorm-topbar firestorm-topbar--routed">
            <a class="brand" href="/" aria-label="Back to the Goal Diggers main page">
                <span class="brand-mark">G</span>
                Goal Diggers
            </a>

            <nav id="firestormNav" class="app-primary-nav" aria-label="App navigation">
                ${or.map(([e,t,a])=>`
                    <a class="app-primary-nav__link" href="#${e}" data-route="${e}" aria-label="${t}" title="${t}">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${a}</svg>
                        <span>${t}</span>
                    </a>
                `).join("")}
                <a class="app-primary-nav__link" href="/" aria-label="Back to the Goal Diggers main page" title="Main site">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9v12h14V9M9 21v-7h6v7"/></svg>
                    <span>Main site</span>
                </a>
            </nav>

            <div class="topbar-actions">
                <button type="button" class="topbar-metric topbar-wallet" data-action="toggle-wallet-balance"
                    aria-label="Reveal coin balance">
                    <span><span class="topbar-wallet__icon" aria-hidden="true">◈</span> Coins</span>
                    <strong data-coin-balance>••••</strong>
                </button>
                <span class="topbar-metric-mask">
                    <a class="topbar-metric" href="#draft" data-route="draft" aria-label="Open my squad">
                        <span>My squad</span>
                        <strong><span id="selectedCount">0</span>/15</strong>
                    </a>
                    <span class="topbar-metric-mask__cover" aria-hidden="true"></span>
                </span>
            </div>
        </header>

        <section class="route-shell">
            <div class="auth-session" aria-label="Account sign-in">
                <span id="authSessionStatus" role="status">Checking sign-in status…</span>
                <button id="authSignOutButton" type="button" class="auth-session__button" data-action="auth-sign-out" hidden>Sign out</button>
                <button id="authEmailToggle" type="button" class="auth-session__button" data-action="auth-email-toggle" hidden>Sign in with email</button>
                <span id="authSessionError" class="auth-session__error" role="alert" hidden></span>
                <form id="authEmailForm" class="auth-email" data-action="auth-email-form" hidden>
                    <label for="authEmail">Email</label>
                    <input id="authEmail" name="email" type="email" autocomplete="email" maxlength="254" required>
                    <label for="authPassword">Password</label>
                    <input id="authPassword" name="password" type="password" autocomplete="current-password" minlength="6" required>
                    <button id="authEmailSubmit" type="submit" class="auth-session__button">Sign in</button>
                    <button id="authEmailMode" type="button" class="auth-session__link" data-action="auth-email-mode">Create an account</button>
                    <button id="authPasswordReset" type="button" class="auth-session__link" data-action="auth-password-reset">Forgot password?</button>
                </form>
            </div>
            <div class="route-hero">
                <div>
                    <p id="routeEyebrow" class="eyebrow">Matchday control room · season 2026/27</p>
                    <h1 id="routeTitle">Own the next 90.</h1>
                    <p id="routeDescription">Build your 15. Lock the season. Shape your XI under the lights.</p>
                </div>
                <div class="route-hero__metrics">
                    <div>
                        <span>Squad built</span>
                        <strong><span id="heroSelectedCount">0</span><small> / 15</small></strong>
                    </div>
                    <div>
                        <span>Budget left</span>
                        <strong id="budgetRemaining">£200.0m</strong>
                    </div>
                    <div>
                        <span>Manager tier</span>
                        <strong id="activeTierLabel">Novice</strong>
                    </div>
                </div>
            </div>

            <section id="fantasyProgress" class="progress-shell" aria-label="User progression">
                <div class="progress-shell__copy">
                    <div>
                        <p class="eyebrow">Manager progression</p>
                        <h2 id="progressLabel">Fresh profile</h2>
                    </div>
                    <div class="progress-shell__stats">
                        <span id="progressStat">0% to next tier</span>
                    </div>
                </div>
                <div class="progress-track" aria-hidden="true">
                    <span id="progressFill" class="progress-track__fill" style="width: 12%"></span>
                </div>
            </section>

            <main id="firestormOutlet" class="route-outlet" aria-live="polite"></main>
        </section>
        <footer id="firestormFooter" class="firestorm-footer">
            <span>Goal Diggers Fantasy LLC · Registered Principal Office: 512 Oak Street, Taylor, PA 18517. All rights reserved. For support, contact support@goaldiggersfantasy.com.</span>
            <span class="firestorm-footer__links"><a href="/terms">Terms</a><a href="/privacy">Privacy</a></span>
        </footer>
    </div>
`;const lr=document.getElementById("firestormOutlet"),cr=document.getElementById("routeEyebrow"),dr=document.getElementById("routeTitle"),ur=document.getElementById("routeDescription"),fr=document.getElementById("activeTierLabel"),pr=document.getElementById("progressLabel"),mr=document.getElementById("progressStat"),gr=document.getElementById("progressFill"),hr=document.getElementById("selectedCount"),yr=document.getElementById("heroSelectedCount"),br=document.getElementById("budgetRemaining"),ye=document.getElementById("authSessionStatus"),Ge=document.getElementById("authSignOutButton"),vt=document.getElementById("authEmailToggle"),Q=document.getElementById("authEmailForm"),be=document.getElementById("authEmail"),Ue=document.getElementById("authPassword"),je=document.getElementById("authEmailSubmit"),He=document.getElementById("authEmailMode"),We=document.getElementById("authPasswordReset"),T=document.getElementById("authSessionError"),vr=Array.from(document.querySelectorAll(".app-primary-nav__link"));let Le="",oe=null,te=!1,Ne=!1,Fe=!1,Te=!1,U=null,ie="sign-in";function ve(){U&&(be.value=""),ye.textContent=U?"Signed in":"Not signed in",Ge.disabled=!1,Ge.hidden=!U,vt.hidden=!!U,Q.hidden=!!U||Q.dataset.open!=="true"}async function wt(){await y.refresh();const e=re();e==="forum"||e==="community"?(y.refreshForum(),y.refreshLeaderboard()):e==="challenge"?y.refreshChallenges():e==="leaderboard"?y.refreshLeaderboard():e==="history"&&y.refreshHistory()}function re(){const e=String(location.hash||"#fantasy").replace(/^#/,"");return Object.prototype.hasOwnProperty.call(Oe,e)?e:"fantasy"}function Ye(){const e=y.state.wallet.coins,t=e==null||e===""?"—":Number.isFinite(Number(e))&&Number(e)>=0?new Intl.NumberFormat(void 0,{maximumFractionDigits:2}).format(Number(e)):"—";document.querySelectorAll("[data-coin-balance]").forEach(o=>{o.textContent=te?t:"••••"}),document.querySelectorAll('[data-action="toggle-wallet-balance"]').forEach(o=>{o.setAttribute("aria-label",te?"Hide coin balance":"Reveal coin balance")});const a=document.querySelector('[data-action="reveal-wallet-balance"]');a instanceof HTMLButtonElement&&(a.textContent=te?"Hide":"Reveal",a.setAttribute("aria-label",te?"Hide coin balance":"Reveal coin balance"))}function wr(e){const t=y.getRouteDescriptor(e);cr.textContent=e==="fantasy"?"Matchday control room · season 2026/27":t.eyebrow,dr.textContent=e==="fantasy"?"Own the next 90.":t.title,ur.textContent=e==="fantasy"?"Build your 15. Lock the season. Shape your XI under the lights.":t.description;const a=y.getActivePlayer();fr.textContent=a?a.stats.tier:"Novice";const o=y.getSelectedPlayers().length;hr.textContent=String(o),yr.textContent=String(o).padStart(2,"0"),br.textContent=`£${y.getBudgetRemaining().toFixed(1)}m`,pr.textContent=y.getProgressionLabel(),mr.textContent=`${y.getProgressionPercent()}% to next tier`,gr.style.width=`${y.getProgressionPercent()}%`,Ye();const r=e==="fantasy";document.getElementById("firestormTopbar").hidden=!1,document.querySelector(".route-hero").hidden=!r,document.getElementById("fantasyProgress").hidden=!r,document.getElementById("firestormFooter").hidden=!1,vr.forEach(u=>{const l=u.dataset.route===e||e==="community"&&u.dataset.route==="forum";u.classList.toggle("is-active",l),u.setAttribute("aria-current",l?"page":"false")})}function Ke(){const e=re(),t=Oe[e]||Oe.fantasy;if(e==="forum"||e==="community"){const a=`${e}:${y.state.forumRoom}`;Le!==a&&(Le=a,y.refreshForum(),y.refreshLeaderboard()),oe||(oe=window.setInterval(()=>{!U||!["forum","community"].includes(re())||(y.refreshForum(!1),y.refreshLeaderboard())},15e3))}else Le="",oe&&(window.clearInterval(oe),oe=null);if(e==="challenge"&&!Ne?(Ne=!0,y.refreshChallenges()):e!=="challenge"&&(Ne=!1),e==="leaderboard"&&!Fe?(Fe=!0,y.refreshLeaderboard()):e!=="leaderboard"&&(Fe=!1),e==="history"&&!Te?(Te=!0,y.refreshHistory()):e!=="history"&&(Te=!1),wr(e),typeof window.renderFantasyRoute!="function")throw new Error("Fantasy route renderer has not been initialized.");window.renderFantasyRoute(lr,t(y),e),Ye(),document.title=`Goal Diggers Fantasy | ${y.getRouteDescriptor(e).title}`}document.addEventListener("click",async e=>{const t=e.target.closest("[data-action]");if(!t)return;const{action:a}=t.dataset;if(a==="auth-email-toggle"){Q.dataset.open="true",Q.hidden=!1,be.focus();return}if(a==="auth-email-mode"){ie=ie==="sign-in"?"sign-up":"sign-in";const o=ie==="sign-up";Q.dataset.mode=ie,je.textContent=o?"Create account":"Sign in",He.textContent=o?"Already have an account? Sign in":"Create an account",Ue.autocomplete=o?"new-password":"current-password",We.hidden=o,T.hidden=!0;return}if(a==="auth-password-reset"){t.disabled=!0,T.hidden=!0;try{await fa(be.value),T.textContent="If an account exists for that address, Firebase will send a password reset email.",T.hidden=!1}catch(o){T.textContent=ge(o),T.hidden=!1}finally{t.disabled=!1}return}if(a==="auth-sign-out"){t.disabled=!0;try{await pa(),U=null,y.clearAccountSquad(),ve(),window.location.reload()}catch(o){T.textContent=ge(o),T.hidden=!1,t.disabled=!1}return}if(a==="set-filter"){y.setFilter(t.dataset.filter||"all");return}if(a==="navigate"){location.hash=t.dataset.route||"fantasy";return}if(a==="select-history-gameweek"){y.selectHistoryGameweek(t.dataset.gameweek);return}if(a==="toggle-starting-player"){y.toggleStartingPlayer(t.dataset.playerId);return}if(a==="focus-player"){y.setActivePlayer(t.dataset.playerId);return}if(a==="toggle-player"){y.togglePlayer(t.dataset.playerId);return}if(a==="auto-pick-squad"){y.autoPickSquad();return}if(a==="lock-season-roster"){y.lockSeasonRoster();return}if(a==="transfer-out"){y.beginTransfer(t.dataset.playerId);return}if(a==="transfer-in"){y.completeTransfer(t.dataset.playerId);return}if(a==="cancel-transfer"){y.cancelTransfer();return}if(a==="set-room"){y.setForumRoom(t.dataset.room||"global");return}if(a==="clear-forum-search"){const o=document.querySelector('[data-action="forum-search"]');o instanceof HTMLInputElement&&(o.value="",bt(""),o.focus());return}if(a==="forum-replies"){y.loadForumReplies(t.dataset.postId);return}if(a==="reply-to-author"){const r=t.closest(".gdf-forum__post")?.querySelector(".gdf-forum__reply-composer"),u=r?.querySelector('textarea[name="message"]');if(r instanceof HTMLFormElement&&u instanceof HTMLTextAreaElement){r.dataset.replyToId=t.dataset.replyId||"",u.value=`@${t.dataset.authorName||"Manager"} `;const l=r.querySelector("[data-forum-counter]");l&&(l.textContent=String(u.value.length)),u.focus()}return}if(a==="challenge-manager"){const o=t.dataset.userId;o&&(y.setCommunityUser(o),location.hash="challenge",y.createChallenge(o,t.dataset.postId));return}if(a==="respond-to-challenge"){y.respondToChallenge(t.dataset.challengeId,t.dataset.decision);return}if(a==="toggle-wallet-balance"||a==="reveal-wallet-balance"){te=!te,Ye();return}if(a==="convert-funded-coins"){y.convertFundedCoins();return}if(a==="set-formation"){y.setFormation(t.dataset.formation||"3-4-3");return}if(a==="set-captain"){y.setCaptain(t.dataset.playerId);return}if(a==="focus-community-user"){y.setCommunityUser(t.dataset.userId);return}if(a==="add-wallet"){y.addWallet();return}if(a==="remove-wallet"){y.removeWallet(t.dataset.walletId);return}if(a==="clear-chat"){y.clearChat();return}if(a==="clear-board"){y.clearBoard();return}if(a==="confirm-lineup"){y.confirmLineup();return}if(a==="refresh-roster"){y.refresh();return}if(a==="answer-arcade"){y.answerArcadeQuestion(t.dataset.questionId,t.dataset.choiceId);return}a==="reset-arcade"&&y.resetArcade()});document.addEventListener("submit",async e=>{const t=e.target;if(!(t instanceof HTMLFormElement)||!t.matches('[data-action="auth-email-form"]'))return;e.preventDefault();const a=ie==="sign-up";je.disabled=!0,He.disabled=!0,We.disabled=!0,T.hidden=!0,ye.textContent=a?"Creating your account…":"Signing in…";try{U=(await ua(be.value,Ue.value,a)).user,Ue.value="",Q.dataset.open="false",ve(),await wt()}catch(o){ye.textContent="Not signed in",T.textContent=ge(o),T.hidden=!1}finally{je.disabled=!1,He.disabled=!1,We.disabled=!1}});document.addEventListener("input",e=>{const t=e.target;if(!(!(t instanceof HTMLInputElement)&&!(t instanceof HTMLTextAreaElement))){if(t.matches('[data-action="forum-search"]')){bt(t.value);const a=document.querySelector('[data-action="clear-forum-search"]');a instanceof HTMLButtonElement&&(a.hidden=t.value.length===0);return}if(t.matches("[data-forum-message]")){const a=t.closest("form")?.querySelector("[data-forum-counter]");a&&(a.textContent=String(t.value.length));return}if(t.matches('[data-action="search-players"]')){y.setQuery(t.value);return}t.matches('[data-action="profile-field"]')&&y.updateProfile(t.dataset.field,t.value)}});document.addEventListener("submit",e=>{const t=e.target;if(t instanceof HTMLFormElement){if(t.matches('[data-action="forum-form"]')){e.preventDefault();const a=t.querySelector('[name="message"]');if(!(a instanceof HTMLTextAreaElement))return;const o=a.value,r=t.querySelector('[type="submit"]');r instanceof HTMLButtonElement&&(r.disabled=!0,r.textContent="Sending your take…"),y.postChat(o).then(u=>{if(u)return;const l=document.querySelector('[data-action="forum-form"] [name="message"]');l instanceof HTMLTextAreaElement&&(l.value=o,l.closest("form")?.querySelector("[data-forum-counter]")?.replaceChildren(String(o.length)),l.focus())});return}if(t.matches('[data-action="forum-reply-form"]')){e.preventDefault();const a=t.querySelector('[name="message"]');if(!(a instanceof HTMLTextAreaElement))return;const o=a.value,r=t.dataset.replyToId,u=t.querySelector('[type="submit"]');u instanceof HTMLButtonElement&&(u.disabled=!0,u.textContent="Sending…"),y.replyToPost(t.dataset.postId,o,r).then(l=>{if(l)return;const c=`[data-action="forum-reply-form"][data-post-id="${CSS.escape(t.dataset.postId||"")}"]`,f=document.querySelector(`${c} [name="message"]`);f instanceof HTMLTextAreaElement&&(f.value=o,f.closest("form")?.querySelector("[data-forum-counter]")?.replaceChildren(String(o.length)),f.focus())});return}if(t.matches('[data-action="profile-save"]')){e.preventDefault();const a=new FormData(t);y.saveProfile({displayName:a.get("displayName"),bio:a.get("bio"),payoutAddress:a.get("payoutAddress"),payoutNetwork:a.get("payoutNetwork")})}}});document.addEventListener("keydown",e=>{const t=e.target;if(!(t instanceof HTMLButtonElement)||!t.matches('.gdf-forum__room-tab[role="tab"]'))return;const a=[...document.querySelectorAll('.gdf-forum__room-tab[role="tab"]')],o=a.indexOf(t);let r;if(e.key==="ArrowRight")r=(o+1)%a.length;else if(e.key==="ArrowLeft")r=(o-1+a.length)%a.length;else if(e.key==="Home")r=0;else if(e.key==="End")r=a.length-1;else return;e.preventDefault(),a[r]?.focus(),a[r]?.click()});window.addEventListener("hashchange",Ke);y.onChange(Ke);Ke();ia().then(async()=>{U=await R(),ve();const e=ca();e&&(T.textContent=ge(e),T.hidden=!1),await y.refresh(),(re()==="forum"||re()==="community")&&y.refreshForum(),re()==="challenge"&&y.refreshChallenges(),la(t=>{(U?.uid||null)!==(t?.uid||null)&&(U=t,T.textContent="",T.hidden=!0,ve(),wt())})}).catch(e=>(console.error("Fantasy authentication initialization failed:",e),ye.textContent="Sign-in is unavailable.",Ge.hidden=!0,vt.hidden=!0,Q.hidden=!0,T.textContent=e instanceof Error?e.message:String(e),T.hidden=!1,y.refresh()));
