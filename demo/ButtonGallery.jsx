import React from 'react';
import * as stylex from '@stylexjs/stylex';
import {HStack} from '@astryxdesign/core/HStack';
import {VStack} from '@astryxdesign/core/VStack';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import Plus from './Plus';

const styles = stylex.create({
  page: {
    backgroundColor: 'var(--color-background-surface)',
  },
  heading: {
    color: 'var(--color-text-primary)', fontSize: 30, lineHeight: '38px',
    fontWeight: '600', marginBottom: 16,
  },
  row: {
    borderBottomStyle: 'solid',
    borderBottomWidth: 1, borderBottomColor: 'var(--color-border)',
  },
  caption: {fontSize: 14, fontWeight: '400', color: 'var(--color-text-secondary)'},
});

const examples = [
  ['Default', {label: 'Cancel'}],
  ['Primary', {label: 'Save', variant: 'primary'}],
  ['Destructive', {label: 'Delete', variant: 'destructive'}],
  ['With icon', {label: 'Add', icon: <Plus />}],
  ['Icon only', {label: 'Add item', icon: <Plus />, isIconOnly: true, tooltip: 'Add item'}],
  ['Loading', {label: 'Loading', isLoading: true}],
  ['Disabled', {label: 'Send', isDisabled: true}],
  ['Long label', {label: 'Save changes and continue', width: 144}],
];

export default function ButtonGallery() {
  return <VStack padding={6} gap={0} xstyle={styles.page}>
    <Text as="h1" xstyle={styles.heading}>Button Gallery</Text>
    {examples.map(([caption, props]) => <HStack key={caption} hAlign="between" vAlign="center" gap={2} height={54} xstyle={styles.row}>
      <Text type="supporting" xstyle={styles.caption}>{caption}</Text>
      <Button {...props} />
    </HStack>)}
  </VStack>;
}
