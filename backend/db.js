const Datastore = require('nedb-promises');
const path = require('path');

const foldersDb = Datastore.create({ filename: path.join(__dirname, 'data', 'folders.db'), autoload: true });
const casesDb = Datastore.create({ filename: path.join(__dirname, 'data', 'cases.db'), autoload: true });
const appSettingsDb = Datastore.create({ filename: path.join(__dirname, 'data', 'appSettings.db'), autoload: true });

module.exports = { foldersDb, casesDb, appSettingsDb };
