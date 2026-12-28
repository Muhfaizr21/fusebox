package config

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestDefaultConfigValid(t *testing.T) {
	cfg := Default()
	if err := cfg.Validate(); err != nil {
		t.Fatalf("expected default config to be valid, got: %v", err)
	}
	if !cfg.IsLoopbackBind() {
		t.Fatalf("expected default 127.0.0.1 bind to be loopback")
	}
}

func TestStoreAPIKeysForbidden(t *testing.T) {
	cfg := Default()
	cfg.Privacy.StoreAPIKeys = true
	err := cfg.Validate()
	if err == nil || !strings.Contains(err.Error(), "store_api_keys") {
		t.Fatalf("expected store_api_keys=true to fail validation, got: %v", err)
	}
}

func TestNonLoopbackRequiresAdminToken(t *testing.T) {
	cfg := Default()
	cfg.Server.Host = "0.0.0.0"
	if err := cfg.Validate(); err == nil {
		t.Fatalf("expected 0.0.0.0 without admin_token to fail validation")
	}

	cfg.Server.AdminToken = "short"
	if err := cfg.Validate(); err == nil {
		t.Fatalf("expected 0.0.0.0 with weak (<16 chars) admin_token to fail validation")
	}

	cfg.Server.AdminToken = "super-secret-remote-admin-token-1234"
	if err := cfg.Validate(); err != nil {
		t.Fatalf("expected 0.0.0.0 with strong admin_token to pass validation, got: %v", err)
	}
}

func TestLoadRejectsUnknownYAMLField(t *testing.T) {
	dir := t.TempDir()
	p := filepath.Join(dir, "bad.yaml")
	if err := os.WriteFile(p, []byte("budget:\n  daily_limt_typo: 10.0\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := Load(p, false); err == nil {
		t.Fatalf("expected unknown YAML field to return error")
	}
}
