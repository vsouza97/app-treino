const a=require('assert');const T=require('./app.js');
const logs=[{date:1,entries:[{exId:'x',sets:[{w:15,r:10},{w:17.5,r:8}]}]},{date:2,entries:[{exId:'x',sets:[{w:12.5,r:10}]},{exId:'y',sets:[]}]}];
a.strictEqual(T.bestOf(logs,'x'),17.5);a.strictEqual(T.bestOf(logs,'z'),0);
a.strictEqual(T.lastOf(logs,'x').date,2);a.strictEqual(T.lastOf(logs,'y'),null);
const w={id:'w',name:'A',items:[{ex:{id:'x'},label:'X',sets:3,reps:10,rest:90}]};
const s=T.newSession(w,logs);a.deepStrictEqual(s.ex[0].sets.map(z=>z.w),[12.5,12.5,12.5]);
s.ex[0].sets[0].done=true;s.ex[0].sets[0].w=20;const f=T.finishSession(s);
a.deepStrictEqual(f.entries[0].sets,[{w:20,r:10}]);a.strictEqual(T.fmtSets(f.entries[0].sets),'20×10');
console.log('ok');
