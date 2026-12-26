// Run only with the owner's SQL export, never arbitrary uploads.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
const [file,sql]=process.argv.slice(2);
const db=new DatabaseSync(file,{readOnly:!sql,allowExtension:false});
try{
 db.exec('PRAGMA trusted_schema=OFF; PRAGMA foreign_keys=OFF; PRAGMA temp_store=MEMORY;');
 if(sql){
  db.exec(readFileSync(sql,'utf8'));
  // Transient transfers, one-use links, push grants, live sessions, secrets
  // and expiring messages must not be recoverable from an archive.
  if(db.prepare("SELECT name FROM pragma_table_info('circle_posts') WHERE name='expires'").get())db.exec('DELETE FROM circle_posts WHERE expires IS NOT NULL');
  if(db.prepare("SELECT name FROM sqlite_master WHERE name='circle_hidden'").get())db.exec('DELETE FROM circle_hidden WHERE NOT EXISTS(SELECT 1 FROM circle_posts p WHERE p.room=circle_hidden.room AND p.seq=circle_hidden.seq)');
  db.exec(`PRAGMA secure_delete=ON;
  DELETE FROM parcels;
  DELETE FROM file_relay;
  DELETE FROM letters WHERE onceonly=1 OR expires IS NOT NULL;
  DELETE FROM service_keys;
  DELETE FROM alert_links;
  DELETE FROM alert_queue;
  DELETE FROM devices;
  DELETE FROM quotas;
  DELETE FROM events;
  DELETE FROM rooms;
  DELETE FROM ink;
  UPDATE calls SET offer=NULL, answer=NULL;
  VACUUM;`);
 }
 if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||db.prepare('PRAGMA foreign_key_check').get())throw Error('Archive integrity failed');
 for(const table of ['members','links','letters','circle_members','circle_posts','circles','sides','calls']){
  db.prepare('SELECT COUNT(*) FROM '+table).get();
 }
 if(!db.prepare('SELECT 1 FROM members LIMIT 1').get())throw Error('Empty database. Archive not published.');
 console.log('SQLite checks passed.');
}finally{db.close()}
