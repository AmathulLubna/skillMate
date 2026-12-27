const fs = require('node:fs')
// The app uses ES modules. Test output is compiled to CommonJS for stock Node.
fs.writeFileSync('.tests-build/package.json', JSON.stringify({ type: 'commonjs' }))
