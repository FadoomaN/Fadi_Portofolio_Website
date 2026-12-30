'use client';

import { follow } from '../content/item-rows';

const HOME = '/home';

/** Stands beside pictures that are easy to mistake for the one on Home. */
export default function HomePictureLink() {
  return (
    <>
      The picture on Home is chosen under{' '}
      <a href={HOME} onClick={(event) => follow(event, HOME)}>
        Home page
      </a>
      .
    </>
  );
}
