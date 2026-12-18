{
  description = "Hide Top Bar: GNOME Shell extension that hides the top bar";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs =
    {
      self,
      nixpkgs,
    }:
    let
      inherit (nixpkgs) lib;

      systems = [
        "x86_64-linux"
        "aarch64-linux"
      ];

      forAllSystems = lib.genAttrs systems;

      # Commit date in the `YYYYMMDDhhmmss` format, or null when it is missing.
      lastModifiedDate =
        if self ? lastModifiedDate && builtins.isString self.lastModifiedDate then
          self.lastModifiedDate
        else
          null;

      # Version in the `0-unstable-YYYY-MM-DD` format.
      version =
        if lastModifiedDate == null then
          "0-unstable"
        else
          "0-unstable-${builtins.substring 0 4 lastModifiedDate}-${builtins.substring 4 2 lastModifiedDate}-${
            builtins.substring 6 2 lastModifiedDate
          }";
    in
    {
      # Packages for a flake input: `inputs.hidetopbar.packages.${system}.default`.
      packages = forAllSystems (
        system:
        let
          pkgs = nixpkgs.legacyPackages.${system};
          hidetopbar = pkgs.callPackage ./nix/package.nix { inherit version; };
        in
        {
          inherit hidetopbar;

          # Default package, so `nix build` and `pkgs.hidetopbar` both work.
          default = hidetopbar;
        }
      );

      # Overlay for a NixOS system flake: adds `gnomeExtensions.hide-top-bar`.
      # This replaces the nixpkgs `gnomeExtensions.hide-top-bar`, which is built
      # from the extensions.gnome.org release.
      overlays.default = final: prev: {
        gnomeExtensions = prev.gnomeExtensions // {
          hide-top-bar = final.callPackage ./nix/package.nix { inherit version; };
        };
      };

      # Check for `nix flake check`: build the package.
      checks = forAllSystems (system: {
        hidetopbar = self.packages.${system}.hidetopbar;
      });

      # Formatter for `nix fmt`.
      formatter = forAllSystems (system: nixpkgs.legacyPackages.${system}.nixfmt);
    };
}
