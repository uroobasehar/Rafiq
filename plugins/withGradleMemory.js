/**
 * Gives the Gradle daemon enough memory for a New Architecture release build (C++ for several ABIs, R8).
 * The template default (2 GB) can run out on CI and on some PCs.
 */
const { withGradleProperties } = require('expo/config-plugins');

module.exports = function withGradleMemory(config, { jvmargs = '-Xmx4096m -XX:MaxMetaspaceSize=1024m -Dfile.encoding=UTF-8' } = {}) {
  return withGradleProperties(config, (cfg) => {
    const props = cfg.modResults.filter((p) => !(p.type === 'property' && p.key === 'org.gradle.jvmargs'));
    props.push({ type: 'property', key: 'org.gradle.jvmargs', value: jvmargs });
    cfg.modResults = props;
    return cfg;
  });
};
