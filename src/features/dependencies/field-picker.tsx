"use client";

import { useEffect, useMemo, useState } from "react";
import { intelligenceStore } from "@/data/intelligence-store";
import { locationFromFact } from "@/domain/dependencies/locations";
import type { ContractLocation, DependencyNode } from "@/domain/dependencies/model";
import type { SpecVersion } from "@/domain/openapi/types";

export function FieldPicker({ source, value, onChange }: {
  source: DependencyNode; value?: ContractLocation; onChange: (value?: ContractLocation) => void;
}) {
  const [versions, setVersions] = useState<SpecVersion[]>([]);
  const [version, setVersion] = useState(value?.versionId || "");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void intelligenceStore.versions(source.apiId).then((items) => {
      if (active) setVersions(items.filter((item) => item.apiId === source.apiId));
    }).catch(() => { if (active) setError("Contract versions could not be loaded."); });
    return () => { active = false; };
  }, [source.apiId]);
  const locations = useMemo(() => {
    const selected = versions.find((item) => item.id === version);
    return selected?.contract.facts.filter((fact) => fact.path === source.path && fact.method.toLowerCase() === source.method?.toLowerCase())
      .flatMap((fact) => {
        const location = locationFromFact(selected.apiId, selected.id, fact);
        return location ? [location] : [];
      }) || [];
  }, [versions, version, source.path, source.method]);
  return <>
    <label className="field">Contract version<select value={version} onChange={(event) => { setVersion(event.target.value); onChange(undefined); }}>
      <option value="">Choose version</option>{versions.map((item) => <option key={item.id} value={item.id}>{item.version}</option>)}
    </select></label>
    <label className="field">Contract field<select value={value?.pointer || ""} onChange={(event) => onChange(locations.find((item) => item.pointer === event.target.value))}>
      <option value="">Choose field</option>{locations.map((item) => <option key={item.pointer} value={item.pointer}>
        {item.direction} {item.status || ""} {item.media || ""} · {item.pointer.split("/schema").at(-1) || "/schema"}
      </option>)}
    </select></label>
    {error && <p role="alert" className="field-error">{error}</p>}
    {version && !locations.length && <p className="form-note">No supported fields for this endpoint in the selected version.</p>}
  </>;
}
