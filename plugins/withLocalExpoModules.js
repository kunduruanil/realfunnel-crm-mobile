/**
 * Expo config plugin: Gradle takes Expo's own modules only from node_modules, never from the internet.
 *
 * Each Expo module ships its Android library in node_modules/<module>/local-maven-repo, which Expo's autolinking
 * appends to every project's repositories, after google() and mavenCentral(). Gradle asks the repositories in
 * order and stops at the first one that answers with an error, so when Maven Central rate-limits the shared EAS
 * build machines (HTTP 429 Too Many Requests) the build fails with "Could not resolve host.exp.exponent:…"
 * before it reaches the local copy.
 *
 * The block below excludes Expo's groups from every remote (http/https) repository of every project, including
 * repositories added later by Expo's autolinking or the build machine, so the local copy is the only source.
 */
const { withProjectBuildGradle } = require('expo/config-plugins');

const MARKER = '// withLocalExpoModules';

const BLOCK = `
${MARKER}: Expo modules come only from node_modules/*/local-maven-repo (see plugins/withLocalExpoModules.js)
allprojects {
  repositories.configureEach { repo ->
    if (!(repo instanceof MavenArtifactRepository)) return
    def scheme = repo.url?.scheme
    if (scheme != 'http' && scheme != 'https') return
    repo.content {
      excludeGroup 'host.exp.exponent'
      excludeGroupByRegex 'expo\\\\.modules\\\\..*'
    }
  }
}
`;

module.exports = function withLocalExpoModules(config) {
  return withProjectBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes(MARKER)) cfg.modResults.contents += BLOCK;
    return cfg;
  });
};
