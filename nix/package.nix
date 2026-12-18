# Package for the Hide Top Bar GNOME Shell extension.
# This is a callPackage-style function. The flake supplies `version`.
{
  lib,
  stdenvNoCC,
  glib,
  gettext,
  version ? "0-unstable",
}:

stdenvNoCC.mkDerivation {
  pname = "gnome-shell-extension-hidetopbar";
  inherit version;

  # Only the extension files go into the package (not the 4.5 MB preview.gif,
  # README, Makefile or the flake).
  src = lib.fileset.toSource {
    root = ../.;
    fileset = lib.fileset.unions [
      ../COPYING.txt
      ../extension.js
      ../convenience.js
      ../intellihide.js
      ../panelVisibilityManager.js
      ../prefs.js
      ../desktopIconsIntegration.js
      ../desktopIdle.js
      ../metadata.json
      ../Settings.ui
      ../schemas
      (lib.fileset.fileFilter (file: file.hasExt "po") ../locale)
    ];
  };

  # `glib-compile-schemas` comes from glib, `msgfmt` from gettext.
  nativeBuildInputs = [
    glib
    gettext
  ];

  buildPhase = ''
    runHook preBuild

    glib-compile-schemas --strict schemas

    for po in locale/*/LC_MESSAGES/*.po; do
      msgfmt -c -o "''${po%.po}.mo" "$po"
    done

    runHook postBuild
  '';

  installPhase = ''
    runHook preInstall

    extdir="$out/share/gnome-shell/extensions/hidetopbar@mathieu.bidon.ca"
    mkdir -p "$extdir"

    cp COPYING.txt extension.js convenience.js intellihide.js panelVisibilityManager.js \
      prefs.js desktopIconsIntegration.js desktopIdle.js metadata.json Settings.ui "$extdir"
    cp -r schemas "$extdir"

    # GNOME Shell loads the translations from the `locale` folder of the
    # extension, because metadata.json sets `gettext-domain`.
    for mo in locale/*/LC_MESSAGES/*.mo; do
      install -Dm644 "$mo" "$extdir/$mo"
    done

    runHook postInstall
  '';

  # These attribute names match the nixpkgs `gnomeExtensions` packages.
  passthru = {
    extensionUuid = "hidetopbar@mathieu.bidon.ca";
    extensionPortalSlug = "hide-top-bar";
  };

  meta = {
    description = "GNOME Shell extension that hides the top bar";
    homepage = "https://github.com/Githopp/gnometweak_hidetopbar";
    license = lib.licenses.gpl3Plus;
    platforms = lib.platforms.linux;
  };
}
