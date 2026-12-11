import {
  BulkUploadCorrections,
  UploadRowError,
  columnsForError,
} from '@components/applications-list-detail/applications-list-bulk-upload/util/bulk-upload-corrections';
import {
  parseUploadCsv,
  writeUploadCsv,
} from '@components/applications-list-detail/applications-list-bulk-upload/util/bulk-upload-csv';

const error = (rowNumber: number, location: string): UploadRowError => ({
  rowNumber,
  location,
  message: 'Check the value',
  errorType: 'DATA_ERROR',
});

describe('bulk upload corrections', () => {
  let state: BulkUploadCorrections;
  beforeEach(() => {
    state = new BulkUploadCorrections();
    state.reset(
      parseUploadCsv(
        'APPLICANT_CODE|APPLICATION_CODE|EXTRA\n0001|BAD|keep\n0002|GOOD|unchanged',
      ),
    );
  });

  it('groups errors by original record and saves only explicitly editable cells', () => {
    state.setErrors([
      error(2, 'applicationCode'),
      error(2, 'standardApplicantCode'),
    ]);
    expect(state.records()).toHaveLength(1);
    state.save(
      2,
      new Map([
        [1, 'FIXED'],
        [2, 'must not change'],
      ]),
    );
    expect(state.fields(2)[1].value).toBe('FIXED');
    expect(state.fields(2)[2].value).toBe('keep');
    expect(state.fields(3)[1].value).toBe('GOOD');
    expect(state.records()[0].changed).toBe(true);
    expect(state.hasChangesSinceValidation()).toBe(true);
  });

  it('retains edits but replaces errors and validation status after another failed upload', () => {
    state.setErrors([error(2, 'applicationCode')]);
    state.save(2, new Map([[1, 'FIXED']]));
    state.setErrors([error(3, 'applicationCode')]);
    expect(state.fields(2)[1].value).toBe('FIXED');
    expect(state.records().map((record) => record.rowNumber)).toEqual([3]);
    expect(state.hasChangesSinceValidation()).toBe(false);
    expect(state.hasChanges()).toBe(true);
    state.save(3, new Map([[1, 'ALSO_FIXED']]));
    expect(writeUploadCsv(state.csv()!, state.edits())).toBe(
      'APPLICANT_CODE|APPLICATION_CODE|EXTRA\n0001|"FIXED"|keep\n0002|"ALSO_FIXED"|unchanged',
    );
  });

  it('does not claim a record changed when saved without edits', () => {
    state.setErrors([error(2, 'applicationCode')]);
    state.save(2, new Map([[1, 'BAD']]));
    expect(state.hasChanges()).toBe(false);
    expect(state.hasChangesSinceValidation()).toBe(false);
  });

  it.each([
    [error(1, 'applicationCode')],
    [error(8, 'applicationCode')],
    [{ ...error(2, 'applicationCode'), errorType: 'HEADER_ERROR' as const }],
  ])(
    'disables all row editing when row identity cannot be trusted: %p',
    (errors) => {
      state.setErrors(errors);
      expect(state.canMapRows()).toBe(false);
      state.save(2, new Map([[1, 'FIXED']]));
      expect(state.hasChanges()).toBe(false);
    },
  );

  it('keeps unsupported errors visible without guessing a column', () => {
    state.setErrors([error(2, 'APPLICATION_LIST')]);
    expect(state.records()[0]).toMatchObject({
      editable: false,
      hasUnmappedErrors: true,
    });
  });

  it('maps grouped respondent errors to the actual canonical columns', () => {
    expect(
      columnsForError('RESP_NAME_ORG/RESP_FORENAME1/RESP_SURNAME', [
        'APPLICATION_CODE',
        'RESP_NAME_ORG',
        'RESP_FIRST_NAME',
        'RESP_MIDDLE_NAME',
        'RESP_LAST_NAME',
      ]),
    ).toEqual([1, 2, 3, 4]);
  });

  it('maps numbered wording fields and legacy middle-name fields without inventing columns', () => {
    expect(
      columnsForError('APPLICATION_TEXT', [
        'APPLICATION_TEXT2',
        'EXTRA',
        'APPLICATION_TEXT1',
      ]),
    ).toEqual([0, 2]);
    expect(
      columnsForError('middleNames', ['RESP_FORENAME2', 'RESP_FORENAME3']),
    ).toEqual([0, 1]);
  });

  it.each([
    ['RESP_FORENAME1', 'RESP_SURNAME', 'RESPONDENT'],
    [
      'RESP_FIRST_NAME',
      'RESP_LAST_NAME',
      'RESP_NAME_ORG/RESP_FORENAME1/RESP_SURNAME',
    ],
  ])(
    'separates group errors from field errors and saves name corrections for %s',
    (firstName, lastName, location) => {
      state.reset(
        parseUploadCsv(
          `RESP_NAME_ORG|${firstName}|${lastName}|RESP_POSTCODE|EXTRA\nExample organisation|Example|Person|invalid|keep`,
        ),
      );
      state.setErrors([
        {
          ...error(2, location),
          message: 'Respondent cannot be both organisation and person',
        },
        { ...error(2, 'postcode'), message: 'Invalid postcode' },
      ]);
      const fields = state.fields(2);
      expect(fields[0]).toMatchObject({
        editable: true,
        messages: [],
        groupMessages: ['Respondent cannot be both organisation and person'],
      });
      expect(fields[3].messages).toEqual(['Invalid postcode']);
      expect(state.records()[0].editable).toBe(true);
      state.save(
        2,
        new Map([
          [0, ''],
          [4, 'ignored'],
        ]),
      );
      expect(state.fields(2)[0].value).toBe('');
      expect(state.fields(2)[1].value).toBe('Example');
      expect(state.fields(2)[4].value).toBe('keep');
      const corrected = parseUploadCsv(
        writeUploadCsv(state.csv()!, state.edits()),
      );
      expect(corrected.records[0].map((cell) => cell.value)).toEqual([
        '',
        'Example',
        'Person',
        'invalid',
        'keep',
      ]);
      state.setErrors([
        { ...error(2, location), message: 'Respondent details are missing' },
      ]);
      expect(state.fields(2)[3].messages).toEqual([]);
      expect(state.fields(2)[0].groupMessages).toEqual([
        'Respondent details are missing',
      ]);
      state.save(2, new Map([[0, 'Corrected organisation']]));
      expect(state.fields(2)[0].value).toBe('Corrected organisation');
    },
  );

  it('requires an amendment to every flagged record since the latest validation', () => {
    state.setErrors([error(2, 'applicationCode'), error(3, 'applicationCode')]);
    expect(state.remainingCorrections()).toBe(2);
    expect(state.canUploadCorrections()).toBe(false);
    state.save(2, new Map([[1, 'FIXED']]));
    expect(state.remainingCorrections()).toBe(1);
    expect(state.canUploadCorrections()).toBe(false);
    state.save(3, new Map([[1, 'UPDATED']]));
    expect(state.canUploadCorrections()).toBe(true);
    state.save(2, new Map([[1, 'BAD']]));
    expect(state.canUploadCorrections()).toBe(false);
    state.save(2, new Map([[1, 'FIXED']]));
    state.setErrors([error(2, 'applicationCode')]);
    expect(state.remainingCorrections()).toBe(1);
    state.save(2, new Map([[1, 'FIXED']]));
    expect(state.canUploadCorrections()).toBe(false);
    state.save(2, new Map([[1, 'SECOND_EDIT']]));
    expect(state.canUploadCorrections()).toBe(true);
    state.save(2, new Map([[1, 'FIXED']]));
    expect(state.canUploadCorrections()).toBe(false);
  });

  it('requires external correction for unmapped errors even after editable fields change', () => {
    state.setErrors([error(2, 'applicationCode'), error(2, 'UNKNOWN_FIELD')]);
    state.save(2, new Map([[1, 'FIXED']]));
    expect(state.requiresExternalCorrection()).toBe(true);
    expect(state.canUploadCorrections()).toBe(false);
    expect(state.hasChanges()).toBe(true);
  });

  it.each(['RESP_SURNAME', 'RESP_LAST_NAME'])(
    'prefixes row messages with the corresponding field labels for %s',
    (surnameHeader) => {
      state.reset(
        parseUploadCsv(
          `APPLICANT_CODE|APPLICATION_CODE|${surnameHeader}\nEXAMPLE|TOO_LONG_CODE|`,
        ),
      );
      state.setErrors([
        {
          ...error(2, 'applicationCode'),
          message: 'size must be between 1 and 10',
        },
        {
          ...error(2, 'respondent.person.name.lastName'),
          message: 'must not be null',
        },
        {
          ...error(2, 'standardApplicantCode'),
          message: 'The standard applicant does not exist',
        },
      ]);
      expect(state.records()[0].messages).toEqual([
        'Application code: size must be between 1 and 10',
        `${surnameHeader === 'RESP_SURNAME' ? 'Respondent surname' : 'Respondent last name'}: must not be null`,
        'Applicant code: The standard applicant does not exist',
      ]);
      expect(state.fields(2)[1].messages).toEqual([
        'size must be between 1 and 10',
      ]);
    },
  );

  it('keeps identical messages for different fields and deduplicates only the same labelled error', () => {
    state.setErrors([
      error(2, 'applicationCode'),
      error(2, 'standardApplicantCode'),
      error(2, 'applicationCode'),
    ]);
    expect(state.records()[0].messages).toEqual([
      'Application code: Check the value',
      'Applicant code: Check the value',
    ]);
  });

  it('labels grouped errors and retains unknown or missing error locations', () => {
    state.setErrors([
      error(2, 'RESPONDENT'),
      error(2, 'UNKNOWN_FIELD'),
      { ...error(2, ''), location: null },
    ]);
    expect(state.records()[0].messages).toEqual([
      'Respondent details: Check the value',
      'UNKNOWN_FIELD: Check the value',
      'Record: Check the value',
    ]);
  });

  it('clears contents and edits when replacing or completing an upload', () => {
    state.setErrors([error(2, 'applicationCode')]);
    state.save(2, new Map([[1, 'FIXED']]));
    state.reset();
    expect(state.csv()).toBeNull();
    expect(state.errors()).toEqual([]);
    expect(state.hasChanges()).toBe(false);
  });
});
