import * as native from '../lib/native';

export function ProjectLink({ kind, onError, children, className }: {
  kind: 'repository' | 'license'; onError: () => void; children: React.ReactNode; className?: string;
}) {
  const url = kind === 'repository' ? 'https://github.com/rlapitzondo/devSplit' : 'https://github.com/rlapitzondo/devSplit/blob/main/LICENSE';
  return <a className={className} href={url} target="_blank" rel="noopener noreferrer" onClick={event => {
    if (!native.desktop) return;
    event.preventDefault();
    void (kind === 'repository' ? native.openProjectGithub() : native.openProjectLicense()).catch(onError);
  }}>{children}</a>;
}
