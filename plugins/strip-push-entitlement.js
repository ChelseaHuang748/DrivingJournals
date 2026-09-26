const { withEntitlementsPlist } = require("expo/config-plugins");

/** expo-widgets always adds aps-environment; strip it for personal dev teams. */
function withStripPushEntitlement(config) {
  return withEntitlementsPlist(config, (mod) => {
    delete mod.modResults["aps-environment"];
    return mod;
  });
}

module.exports = withStripPushEntitlement;
