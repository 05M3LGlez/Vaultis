import test from "node:test";
import assert from "node:assert/strict";
import { loadPreferences, savePreferences, normalizePreferences } from "../src/preferences.js";
function createStorage() {
 const values=new Map();
 return {getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>values.set(key,String(value))};
}
test("persists and restores idle timeout and appearance theme",()=>{
 const storage=createStorage();
 assert.equal(savePreferences({idleMinutes:3,theme:"dark"},storage),true);
 assert.deepEqual(loadPreferences(storage),{idleMinutes:3,theme:"dark"});
});
test("preserves old preference records and defaults invalid values",()=>{
 const storage=createStorage();storage.setItem("vaultis.preferences.v1",JSON.stringify({idleMinutes:3}));
 assert.deepEqual(loadPreferences(storage),{idleMinutes:3,theme:"system"});
 assert.deepEqual(normalizePreferences({idleMinutes:999,theme:"neon"}),{idleMinutes:5,theme:"system"});
 storage.setItem("vaultis.preferences.v1","{invalid");
 assert.deepEqual(loadPreferences(storage),{idleMinutes:5,theme:"system"});
});
test("handles unavailable preference storage without breaking the app",()=>{
 const storage={getItem(){throw new Error("blocked")},setItem(){throw new Error("blocked")}};
 assert.deepEqual(loadPreferences(storage),{idleMinutes:5,theme:"system"});
 assert.equal(savePreferences({idleMinutes:10,theme:"light"},storage),false);
});
