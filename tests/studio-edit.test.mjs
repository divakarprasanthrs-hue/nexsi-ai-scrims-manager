import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultRules,standings} from '../public/core.mjs';
import {saveMatchRows,resetResults,restoreResults,resetTournament,restoreTournament} from '../public/workflow.mjs';
import {studioScoreEditor,commandDashboard} from '../public/simple-ui.mjs';
const teams=[{id:'a',name:'Alpha'},{id:'b',name:'Beta'}];
function tournament(){return {id:'t',name:'Test',teams,planned:2,rules:defaultRules(),matches:[],workflowLocked:true};}
test('manual edits replace a match and update cumulative scores',()=>{
 const t=tournament();
 saveMatchRows(t,1,[{teamId:'a',kills:5,totalPoints:17,win:1},{teamId:'b',kills:3,totalPoints:12,win:0}]);
 saveMatchRows(t,2,[{teamId:'a',kills:2,totalPoints:8,win:0},{teamId:'b',kills:4,totalPoints:16,win:1}]);
 const id=t.matches[0].id;
 saveMatchRows(t,1,[{teamId:'a',kills:6,totalPoints:20,win:1},{teamId:'b',kills:3,totalPoints:12,win:0}]);
 assert.equal(t.matches.length,2);
 assert.equal(t.matches[0].id,id);
 assert.equal(standings(teams,t.matches,t.rules).find(x=>x.id==='a').tp,28);
 assert.match(studioScoreEditor(t,id),/Alpha total points/);
});
test('reset preserves roster and planned matches and can be restored',()=>{
 const t=tournament();
 saveMatchRows(t,1,[{teamId:'a',kills:5,totalPoints:17,win:1}]);
 resetResults(t);
 assert.equal(t.matches.length,0);assert.equal(t.teams.length,2);assert.equal(t.planned,2);
 assert.match(commandDashboard(t,()=>''),/Restore reset scores/);
 restoreResults(t);
 assert.equal(t.matches.length,1);assert.equal(t.matches[0].rows[0].totalPoints,17);
 assert.throws(()=>restoreResults(t));
});
test('new matches must follow the planned sequence',()=>{
 const t=tournament();
 assert.throws(()=>saveMatchRows(t,2,[{teamId:'a',kills:1,totalPoints:1}]));
 assert.throws(()=>resetResults(t));
});

test('restoring a reset preserves newer matches in the backup',()=>{
 const t=tournament();
 saveMatchRows(t,1,[{teamId:'a',kills:5,totalPoints:17,win:1}]);
 resetResults(t);
 saveMatchRows(t,1,[{teamId:'b',kills:4,totalPoints:16,win:1}]);
 restoreResults(t);
 assert.equal(t.matches[0].rows[0].teamId,'a');
 assert.equal(t.scoreResetBackup.matches[0].rows[0].teamId,'b');
 restoreResults(t);
 assert.equal(t.matches[0].rows[0].teamId,'b');
 assert.equal(t.scoreResetBackup.matches[0].rows[0].teamId,'a');
});

test('full tournament reset clears points and roster and restores both',()=>{
 const t=tournament();
 saveMatchRows(t,1,[{teamId:'a',kills:5,totalPoints:17,win:1}]);
 t.lobbies=[{teamId:'a'}];
 resetTournament(t);
 assert.deepEqual(t.teams,[]);assert.deepEqual(t.matches,[]);assert.deepEqual(t.lobbies,[]);
 assert.equal(t.workflowLocked,false);assert.equal(t.planned,2);
 restoreTournament(t);
 assert.equal(t.teams.length,2);assert.equal(t.matches[0].rows[0].totalPoints,17);
 restoreTournament(t);
 assert.equal(t.matches.length,0);
});

test('dashboard exposes manual points and full tournament reset',()=>{
 const html=commandDashboard(tournament(),()=>'');
 assert.match(html,/data-action="manual-points"/);
 assert.match(html,/data-action="reset-active-tournament"/);
});
