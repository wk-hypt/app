const { getRandomBytes } = require('expo-crypto')

exports.randomBytes = (size) => getRandomBytes(size)
