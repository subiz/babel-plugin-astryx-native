import React from 'react';
import {Divider} from '@astryxdesign/core/Divider';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {VStack} from '@astryxdesign/core/Stack';
import SwitchDemo from './SwitchDemo';

export default function SourceDemo() {
  return <VStack gap={6}><SwitchDemo/><MetadataList title={<Divider label="Report summary"/>} columns="single" maxNumOfItems={2}>
    <MetadataListItem label="Report">Weekly pipeline review</MetadataListItem>
    <MetadataListItem label="Runs">Mondays at 08:00 PT</MetadataListItem>
    <MetadataListItem label="Sent to">2 recipients</MetadataListItem>
  </MetadataList></VStack>;
}
