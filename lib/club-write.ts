import {clubStorage} from './club-d1';
import {seekingDuel} from './pet-duel-seeking';
import {createClubWriter} from './club-services/commands';
export type {ClubWriteBody} from './club-services/commands';

export const clubWrite=createClubWriter(clubStorage,seekingDuel);
