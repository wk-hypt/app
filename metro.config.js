const { getDefaultConfig } = require('expo/metro-config')
const path = require('path')

const config = getDefaultConfig(__dirname)
const cryptoShim = path.resolve(__dirname, 'src/shims/crypto.js')
const bcryptEntry = path.resolve(__dirname, 'node_modules/bcryptjs/dist/bcrypt.js')

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'bcryptjs') {
    return { type: 'sourceFile', filePath: bcryptEntry }
  }
  const origin = (context.originModulePath ?? '').replaceAll('\\', '/')
  if (moduleName === 'crypto' && origin.includes('/bcryptjs/')) {
    return { type: 'sourceFile', filePath: cryptoShim }
  }
  return context.resolveRequest(context, moduleName, platform)
}

module.exports = config
