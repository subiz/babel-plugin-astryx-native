import React, {useState} from 'react';
import {VStack} from '@astryxdesign/core/Stack';
import {Switch} from '@astryxdesign/core/Switch';

export default function SwitchDemo() {
  const [enabled, setEnabled] = useState(false);
  const [compact, setCompact] = useState(true);
  const [saved, setSaved] = useState(false);
  return <VStack gap={4}>
    <Switch label="Notifications" description="Tap the label or drag the switch."
      value={enabled} onChange={setEnabled}/>
    <Switch label="Compact layout" value={compact} onChange={setCompact} size="sm"
      labelPosition="start" labelSpacing="spread" width="100%"/>
    <Switch label="Save preference" description="Shows a spinner while saving."
      value={saved} changeAction={async next => {
        await new Promise(resolve => setTimeout(resolve, 1000));
        setSaved(next);
      }}/>
    <Switch label="Managed setting" value isDisabled disabledMessage="Managed by your administrator."
      description="This setting cannot be changed."/>
    <Switch label="Accept updates" value={enabled} onChange={setEnabled} isRequired
      status={!enabled ? {type: 'error', message: 'Enable updates to continue.'} : undefined}/>
    <Switch label="Hidden label setting" isLabelHidden value={compact} onChange={setCompact}/>
  </VStack>;
}
