class BrokerAdapter {
  async parse(_filePath) {
    throw new Error('parse(filePath) must be implemented by subclasses');
  }
}

module.exports = { BrokerAdapter };