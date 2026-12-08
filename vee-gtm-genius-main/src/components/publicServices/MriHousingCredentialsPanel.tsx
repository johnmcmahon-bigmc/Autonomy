
import { useState } from 'react';
import { KeyRound, Loader2, Power } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useConnectMriHousing, useDisconnectMriHousing, useMriHousingConnection } from '@/hooks/useMriHousingConnection';
import { MriHousingPreviewPanel } from '@/components/publicServices/MriHousingPreviewPanel';

export function MriHousingCredentialsPanel() {
  const { connection, isLoading } = useMriHousingConnection();
  const connect = useConnectMriHousing();
  const disconnect = useDisconnectMriHousing();
  const { toast } = useToast();
  const [connectionName, setConnectionName] = useState('');
  const [environment, setEnvironment] = useState<'test' | 'staging' | 'production'>('test');
  const [baseUrl, setBaseUrl] = useState('');
  const [authKey, setAuthKey] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const complete = [connectionName, baseUrl, authKey, username, password].every((value) => value.trim());

  async function handleConnect() {
    try {
      await connect.mutateAsync({ connectionName, environment, baseUrl, authKey, username, password });
      setAuthKey('');
      setPassword('');
      toast({ title: 'MRI Housing connected', description: 'The organisation can now use supported MRI capabilities in procedures.' });
    } catch (error) {
      toast({ title: 'Connection failed', description: error instanceof Error ? error.message : 'MRI Housing could not be connected.', variant: 'destructive' });
    }
  }

  async function handleDisconnect() {
    if (!connection) return;
    try {
      await disconnect.mutateAsync(connection.id);
      toast({ title: 'MRI Housing disconnected' });
    } catch (error) {
      toast({ title: 'Disconnect failed', description: error instanceof Error ? error.message : 'Could not remove the connection.', variant: 'destructive' });
    }
  }

  return (
    <div className="space-y-4">
    <Card className="border-border/60 bg-white/80 p-4 sm:p-5">
      <div className="mb-4 flex items-center gap-2"><KeyRound className="h-4 w-4 text-mt-accent" /><h2 className="text-sm font-semibold text-foreground">Connection setup</h2></div>
      {isLoading ? (
        <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Checking MRI Housing connection…</div>
      ) : connection ? (
        <div className="space-y-4">
          <div className="rounded-ds-12 border border-mt-accent/20 bg-mt-accent/[0.05] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><p className="text-sm font-semibold text-foreground">{connection.connection_name}</p><p className="mt-1 text-xs capitalize text-muted-foreground">{connection.environment} environment · validated {connection.last_validated_at ? new Date(connection.last_validated_at).toLocaleString('en-GB') : 'recently'}</p></div>
              <span className="inline-flex items-center gap-2 rounded-full bg-mt-accent/10 px-3 py-1 text-xs font-semibold text-mt-accent"><span className="h-2 w-2 rounded-full bg-mt-accent" />Connected</span>
            </div>
          </div>
          <p className="text-xs leading-5 text-muted-foreground">Credentials are encrypted and resolved automatically at runtime. Procedure designers never see or select this connection.</p>
          <Button variant="outline" size="sm" onClick={handleDisconnect} disabled={disconnect.isPending} className="gap-2"><Power className="h-4 w-4" />Disconnect</Button>
        </div>

      ) : (
        <div className="space-y-4">
          <p className="text-xs leading-5 text-muted-foreground">Provide the organisation’s MRI AccuServ connection. These values are used server-side and are never copied into procedure nodes.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><Label htmlFor="mri-connection-name">Connection name</Label><Input id="mri-connection-name" value={connectionName} onChange={(event) => setConnectionName(event.target.value)} placeholder="LBBD AccuServ Test" className="mt-1.5" /></div>
            <div><Label htmlFor="mri-environment">Environment</Label><select id="mri-environment" value={environment} onChange={(event) => setEnvironment(event.target.value as typeof environment)} className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="test">Test</option><option value="staging">Staging</option><option value="production">Production</option></select></div>
          </div>
          <div><Label htmlFor="mri-base-url">Base API URL</Label><Input id="mri-base-url" value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} placeholder="https://tenant.accuserv.cloud/AccuRESTAPItest/API" className="mt-1.5 font-mono text-xs" /></div>
          <div><Label htmlFor="mri-auth-key">Authentication key</Label><Input id="mri-auth-key" type="password" value={authKey} onChange={(event) => setAuthKey(event.target.value)} placeholder="Bearer key" className="mt-1.5 font-mono text-xs" /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><Label htmlFor="mri-username">Username</Label><Input id="mri-username" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="ORCHARDAPI" className="mt-1.5" /></div>
            <div><Label htmlFor="mri-password">Password</Label><Input id="mri-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5" /></div>
          </div>
          <Button onClick={handleConnect} disabled={!complete || connect.isPending} className="gap-2">{connect.isPending && <Loader2 className="h-4 w-4 animate-spin" />}{connect.isPending ? 'Connecting…' : 'Connect MRI Housing'}</Button>
        </div>
      )}
    </Card>
    {connection && <MriHousingPreviewPanel />}
    </div>
  );
}

