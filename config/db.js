const mongoose = require('mongoose');

// Auto-escape unencoded special characters in connection string password (e.g. '@')
function getSafeMongoUri(uri) {
  if (!uri) return uri;
  if (!uri.startsWith('mongodb://') && !uri.startsWith('mongodb+srv://')) {
    return uri;
  }
  
  const isSrv = uri.startsWith('mongodb+srv://');
  const protocol = isSrv ? 'mongodb+srv://' : 'mongodb://';
  const withoutProtocol = uri.substring(protocol.length);
  
  let endOfHostIndex = withoutProtocol.indexOf('/');
  if (endOfHostIndex === -1) {
    endOfHostIndex = withoutProtocol.indexOf('?');
  }
  if (endOfHostIndex === -1) {
    endOfHostIndex = withoutProtocol.length;
  }
  
  const connectionPart = withoutProtocol.substring(0, endOfHostIndex);
  const pathPart = withoutProtocol.substring(endOfHostIndex);
  
  const lastAtIdx = connectionPart.lastIndexOf('@');
  if (lastAtIdx === -1) {
    return uri;
  }
  
  const credentials = connectionPart.substring(0, lastAtIdx);
  const host = connectionPart.substring(lastAtIdx + 1);
  
  const firstColonIdx = credentials.indexOf(':');
  if (firstColonIdx === -1) {
    return uri;
  }
  
  const username = credentials.substring(0, firstColonIdx);
  const password = credentials.substring(firstColonIdx + 1);
  
  // Bulletproof double-encoding prevention
  const decodedPassword = decodeURIComponent(password);
  const encodedPassword = encodeURIComponent(decodedPassword);
  
  return `${protocol}${username}:${encodedPassword}@${host}${pathPart}`;
}

const connectDB = async () => {
  try {
    const safeUri = getSafeMongoUri(process.env.MONGODB_URI);
    const conn = await mongoose.connect(safeUri);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (err) {
    console.error(`Error connecting to MongoDB: ${err.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
module.exports.getSafeMongoUri = getSafeMongoUri;
