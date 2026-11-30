import { useSite } from "./site-layout";

const repositoryTrees: Partial<Record<string, string>> = {
  CTFs: "CTFs/\n├── Compfest/\n├── CyberJawara/\n├── Gemastik/\n├── picoCTF/\n└── classicPwn.md",
  dotfiles:
    "dotfiles/\n├── fish/.config/fish\n├── ghostty/.config/ghostty\n├── nix/.config/nix\n└── nvim/.config/nvim",
};

export function ProjectPreview({ name }: { name: string }) {
  const { t } = useSite();
  const tree = repositoryTrees[name];
  if (tree) {
    return (
      <div className="project-preview" data-preview={name}>
        <div className="preview-heading">
          <span aria-hidden="true">⌘</span> {name}
        </div>
        <pre>{tree}</pre>
      </div>
    );
  }
  if (name !== "raft-python") return null;
  return (
    <div className="project-preview" data-preview="raft">
      <div className="preview-heading">
        <span aria-hidden="true">⌘</span> raft-python
      </div>
      <svg className="raft-topology" viewBox="0 0 340 140" role="img" aria-label={t.raftDiagram}>
        <path d="M170 44V74H65V96M170 74H275V96" />
        <rect x="118" y="12" width="104" height="40" className="raft-leader" />
        <rect x="13" y="96" width="104" height="36" />
        <rect x="223" y="96" width="104" height="36" />
        <text x="170" y="37">
          {t.raftLeader}
        </text>
        <text x="65" y="119">
          {t.raftFollower}
        </text>
        <text x="275" y="119">
          {t.raftFollower}
        </text>
      </svg>
      <code className="preview-command">$ make server-local</code>
    </div>
  );
}
