import journal from './meta/_journal.json';
import m0000 from './0000_init.sql';
import m0001 from './0001_orange_brother_voodoo.sql';
import m0002 from './0002_lively_tusk.sql';
import m0003 from './0003_ambiguous_havok.sql';
import m0004 from './0004_sync_uid.sql';
import m0005 from './0005_sync_triggers.sql';

  export default {
    journal,
    migrations: {
      m0000,
m0001,
m0002,
m0003,
m0004,
m0005
    }
  }
  