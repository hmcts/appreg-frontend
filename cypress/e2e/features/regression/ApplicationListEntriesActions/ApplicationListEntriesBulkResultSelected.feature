Feature: Applications List  - Bulk Result Selected

    @regression @applicationsList @ARCPOC-965 @ARCPOC-1072 @ARCPOC-1267 @ARCPOC-1226 @ARCPOC-1444 @ARCPOC-1360 @ARCPOC-1748 @ARCPOC-1822 @ARCPOC-1228 @ARCPOC-1957 @ARCPOC-1971 @tp
    Scenario Outline: Application List - Result Selected - 8 ALEs Mixed Applicant Types
        Given User Authenticates Via API As "<User>"
        When User Makes POST API Request To "/application-lists" With Body:
            | date      | time   | status   | description   | courtLocationCode   |
            | <APIDate> | <Time> | <Status> | <Description> | <courtLocationCode> |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "listId"
        # Entry 1 - Organisation applicant + Organisation respondent
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                               | null                               |
            | applicationCode                                     | AP99001                            |
            | applicant.organisation.name                         | Test Acme Industries {SCENARIO_ID} |
            | applicant.organisation.contactDetails.addressLine1  | {SCENARIO_ID} King Street          |
            | applicant.organisation.contactDetails.addressLine2  | Westminster                        |
            | applicant.organisation.contactDetails.addressLine3  | London                             |
            | applicant.organisation.contactDetails.addressLine4  | Greater London                     |
            | applicant.organisation.contactDetails.addressLine5  | United Kingdom                     |
            | applicant.organisation.contactDetails.postcode      | SW1A 1AA                           |
            | applicant.organisation.contactDetails.phone         | 0203{RANDOM}                       |
            | applicant.organisation.contactDetails.mobile        | 07123{RANDOM}                      |
            | applicant.organisation.contactDetails.email         | {SCENARIO_ID}@example.com          |
            | respondent.organisation.name                        | Test Respondent Ltd {SCENARIO_ID}  |
            | respondent.organisation.contactDetails.addressLine1 | {SCENARIO_ID} Market Road          |
            | respondent.organisation.contactDetails.addressLine2 | Bristol                            |
            | respondent.organisation.contactDetails.addressLine3 | Avon                               |
            | respondent.organisation.contactDetails.addressLine4 | United Kingdom                     |
            | respondent.organisation.contactDetails.postcode     | BS15 5AA                           |
            | respondent.organisation.contactDetails.phone        | 0117{RANDOM}                       |
            | respondent.organisation.contactDetails.mobile       | 07984{RANDOM}                      |
            | wordingFields.0.key                                 | Date of Hearing                    |
            | wordingFields.0.value                               | "{SCENARIO_ID}"                    |
            | hasOffsiteFee                                       | true                               |
            | caseReference                                       | CASE-{RANDOM}                      |
            | notes                                               | Case noted with ref {SCENARIO_ID}  |
            | lodgementDate                                       | todayiso                           |
            | officials.0.title                                   | Mr                                 |
            | officials.0.surname                                 | Turner {SCENARIO_ID}               |
            | officials.0.forename                                | Graham                             |
            | officials.0.type                                    | MAGISTRATE                         |
        Then User Verify Response Status Code Should Be "201"
        # Entry 2 - Person applicant + Person respondent
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                         | null                                |
            | applicationCode                               | AP99001                             |
            | applicant.person.name.title                   | Mr                                  |
            | applicant.person.name.lastName                | Taylor {SCENARIO_ID}                |
            | applicant.person.name.firstName               | Henry                               |
            | applicant.person.name.middleName              | James                               |
            | applicant.person.contactDetails.addressLine1  | {SCENARIO_ID} King Street           |
            | applicant.person.contactDetails.addressLine2  | Westminster                         |
            | applicant.person.contactDetails.addressLine3  | London                              |
            | applicant.person.contactDetails.addressLine4  | Greater London                      |
            | applicant.person.contactDetails.addressLine5  | United Kingdom                      |
            | applicant.person.contactDetails.postcode      | SW1A 1AA                            |
            | applicant.person.contactDetails.phone         | 0203{RANDOM}                        |
            | applicant.person.contactDetails.mobile        | 07123{RANDOM}                       |
            | applicant.person.contactDetails.email         | applicant{SCENARIO_ID}@example.com  |
            | respondent.person.name.title                  | Ms                                  |
            | respondent.person.name.lastName               | Clark {SCENARIO_ID}                 |
            | respondent.person.name.firstName              | Emily                               |
            | respondent.person.name.middleName             | Rose                                |
            | respondent.person.contactDetails.addressLine1 | {SCENARIO_ID} Market Road           |
            | respondent.person.contactDetails.addressLine2 | Bristol                             |
            | respondent.person.contactDetails.addressLine3 | Avon                                |
            | respondent.person.contactDetails.addressLine4 | United Kingdom                      |
            | respondent.person.contactDetails.postcode     | BS15 5AA                            |
            | respondent.person.contactDetails.phone        | 0117{RANDOM}                        |
            | respondent.person.contactDetails.mobile       | 07984{RANDOM}                       |
            | respondent.person.contactDetails.email        | respondent{SCENARIO_ID}@example.com |
            | respondent.person.dateOfBirth                 | todayiso-25y                        |
            | wordingFields.0.key                           | Date of Hearing                     |
            | wordingFields.0.value                         | "{SCENARIO_ID}"                     |
            | hasOffsiteFee                                 | true                                |
            | caseReference                                 | CASE-{RANDOM}                       |
            | accountNumber                                 | ACC-E2-{RANDOM}                     |
            | notes                                         | Case noted with ref {SCENARIO_ID}   |
            | lodgementDate                                 | todayiso                            |
        Then User Verify Response Status Code Should Be "201"
        # Entry 3 - Person applicant + Organisation respondent
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                               | null                                |
            | applicationCode                                     | EF99001                             |
            | applicant.person.name.title                         | Mrs                                 |
            | applicant.person.name.lastName                      | Johnson {SCENARIO_ID}               |
            | applicant.person.name.firstName                     | Sarah                               |
            | applicant.person.name.middleName                    | Louise                              |
            | applicant.person.contactDetails.addressLine1        | {SCENARIO_ID} High Street           |
            | applicant.person.contactDetails.addressLine2        | Manchester                          |
            | applicant.person.contactDetails.addressLine3        | Greater Manchester                  |
            | applicant.person.contactDetails.postcode            | M1 1AA                              |
            | applicant.person.contactDetails.phone               | 0161{RANDOM}                        |
            | applicant.person.contactDetails.mobile              | 07700{RANDOM}                       |
            | applicant.person.contactDetails.email               | applicant{SCENARIO_ID}@example.com  |
            | respondent.organisation.name                        | Greenfield Consulting {SCENARIO_ID} |
            | respondent.organisation.contactDetails.addressLine1 | {SCENARIO_ID} Park Lane             |
            | respondent.organisation.contactDetails.addressLine2 | Birmingham                          |
            | respondent.organisation.contactDetails.addressLine3 | West Midlands                       |
            | respondent.organisation.contactDetails.postcode     | B1 1AA                              |
            | respondent.organisation.contactDetails.phone        | 0121{RANDOM}                        |
            | respondent.organisation.contactDetails.mobile       | 07800{RANDOM}                       |
            | wordingFields.0.key                                 | account balance                     |
            | wordingFields.0.value                               | {SCENARIO_ID}                       |
            | hasOffsiteFee                                       | false                               |
            | caseReference                                       | CASE-{RANDOM}                       |
            | accountNumber                                       | ACC-E3-{RANDOM}                     |
            | notes                                               | Case noted with ref {SCENARIO_ID}   |
            | lodgementDate                                       | todayiso                            |
        Then User Verify Response Status Code Should Be "201"
        # Entry 4 - Organisation applicant + Person respondent
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                              | null                                |
            | applicationCode                                    | AP99001                             |
            | applicant.organisation.name                        | Apex Solutions Ltd {SCENARIO_ID}    |
            | applicant.organisation.contactDetails.addressLine1 | {SCENARIO_ID} King Street           |
            | applicant.organisation.contactDetails.addressLine2 | Leeds                               |
            | applicant.organisation.contactDetails.addressLine3 | West Yorkshire                      |
            | applicant.organisation.contactDetails.addressLine4 | United Kingdom                      |
            | applicant.organisation.contactDetails.postcode     | WS4A 5AA                            |
            | applicant.organisation.contactDetails.phone        | 0113{RANDOM}                        |
            | applicant.organisation.contactDetails.mobile       | 07600{RANDOM}                       |
            | applicant.organisation.contactDetails.email        | {SCENARIO_ID}@example.com           |
            | respondent.person.name.title                       | Mr                                  |
            | respondent.person.name.lastName                    | Smith {SCENARIO_ID}                 |
            | respondent.person.name.firstName                   | John                                |
            | respondent.person.contactDetails.addressLine1      | {SCENARIO_ID} Queen Street          |
            | respondent.person.contactDetails.addressLine2      | Leeds                               |
            | respondent.person.contactDetails.addressLine3      | West Yorkshire                      |
            | respondent.person.contactDetails.postcode          | LS1 1AA                             |
            | respondent.person.contactDetails.phone             | 0113{RANDOM}                        |
            | respondent.person.contactDetails.mobile            | 07500{RANDOM}                       |
            | respondent.person.contactDetails.email             | respondent{SCENARIO_ID}@example.com |
            | respondent.person.dateOfBirth                      | todayiso-30y                        |
            | wordingFields.0.key                                | Date of Hearing                     |
            | wordingFields.0.value                              | "{SCENARIO_ID}"                     |
            | hasOffsiteFee                                      | true                                |
            | caseReference                                      | CASE-{RANDOM}                       |
            | notes                                              | Case noted with ref {SCENARIO_ID}   |
            | lodgementDate                                      | todayiso                            |
        Then User Verify Response Status Code Should Be "201"
        # Entry 5 - Person applicant + Person respondent (pre-set with result via API)
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                         | null                                |
            | applicationCode                               | EF99001                             |
            | applicant.person.name.title                   | Mr                                  |
            | applicant.person.name.lastName                | Brown {SCENARIO_ID}                 |
            | applicant.person.name.firstName               | James                               |
            | applicant.person.name.middleName              | Edward                              |
            | applicant.person.contactDetails.addressLine1  | {SCENARIO_ID} Victoria Road         |
            | applicant.person.contactDetails.addressLine2  | Sheffield                           |
            | applicant.person.contactDetails.addressLine3  | South Yorkshire                     |
            | applicant.person.contactDetails.postcode      | S1 1AA                              |
            | applicant.person.contactDetails.phone         | 0114{RANDOM}                        |
            | applicant.person.contactDetails.mobile        | 07400{RANDOM}                       |
            | applicant.person.contactDetails.email         | applicant{SCENARIO_ID}@example.com  |
            | respondent.person.name.title                  | Ms                                  |
            | respondent.person.name.lastName               | Davis {SCENARIO_ID}                 |
            | respondent.person.name.firstName              | Laura                               |
            | respondent.person.contactDetails.addressLine1 | {SCENARIO_ID} Church Lane           |
            | respondent.person.contactDetails.addressLine2 | Liverpool                           |
            | respondent.person.contactDetails.addressLine3 | Merseyside                          |
            | respondent.person.contactDetails.postcode     | L1 1AA                              |
            | respondent.person.contactDetails.phone        | 0151{RANDOM}                        |
            | respondent.person.contactDetails.mobile       | 07300{RANDOM}                       |
            | respondent.person.contactDetails.email        | respondent{SCENARIO_ID}@example.com |
            | respondent.person.dateOfBirth                 | todayiso-35y                        |
            | wordingFields.0.key                           | account balance                     |
            | wordingFields.0.value                         | {SCENARIO_ID}                       |
            | hasOffsiteFee                                 | false                               |
            | caseReference                                 | CASE-{RANDOM}                       |
            | accountNumber                                 | ACC-E5-{RANDOM}                     |
            | notes                                         | Case noted with ref {SCENARIO_ID}   |
            | lodgementDate                                 | todayiso                            |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "entryId"
        When User Makes POST API Request To "/application-lists/:listId/entries/:entryId/results" With Json Body
            """
            {
                "resultCode": "RTC",
                "wordingFields": [
                    {
                        "key": "Date",
                        "value": "24-02-2026"
                    },
                    {
                        "key": "Courthouse",
                        "value": "London Courthouse"
                    }
                ]
            }
            """
        Then User Verify Response Status Code Should Be "201"
        # Entry 6 - Standard applicant APP036 + Person respondent
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                         | BGAS                                |
            | applicationCode                               | AP99001                             |
            | respondent.person.name.title                  | Mr                                  |
            | respondent.person.name.lastName               | Wilson {SCENARIO_ID}                |
            | respondent.person.name.firstName              | Robert                              |
            | respondent.person.contactDetails.addressLine1 | {SCENARIO_ID} Station Road          |
            | respondent.person.contactDetails.addressLine2 | Newcastle                           |
            | respondent.person.contactDetails.addressLine3 | Tyne and Wear                       |
            | respondent.person.contactDetails.postcode     | NE1 1AA                             |
            | respondent.person.contactDetails.phone        | 0191{RANDOM}                        |
            | respondent.person.contactDetails.mobile       | 07200{RANDOM}                       |
            | respondent.person.contactDetails.email        | respondent{SCENARIO_ID}@example.com |
            | respondent.person.dateOfBirth                 | todayiso-40y                        |
            | wordingFields.0.key                           | Date of Hearing                     |
            | wordingFields.0.value                         | "{SCENARIO_ID}"                     |
            | hasOffsiteFee                                 | false                               |
            | caseReference                                 | CASE-{RANDOM}                       |
            | accountNumber                                 | ACC-E6-{RANDOM}                     |
            | notes                                         | Case noted with ref {SCENARIO_ID}   |
            | lodgementDate                                 | todayiso                            |
        Then User Verify Response Status Code Should Be "201"
        # Entry 7 - Standard applicant APP013 + Organisation respondent
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                               | Total                             |
            | applicationCode                                     | EF99001                           |
            | respondent.organisation.name                        | Metro Finance Ltd {SCENARIO_ID}   |
            | respondent.organisation.contactDetails.addressLine1 | {SCENARIO_ID} Broad Street        |
            | respondent.organisation.contactDetails.addressLine2 | Edinburgh                         |
            | respondent.organisation.contactDetails.addressLine3 | Scotland                          |
            | respondent.organisation.contactDetails.postcode     | EH1 1AA                           |
            | respondent.organisation.contactDetails.phone        | 0131{RANDOM}                      |
            | respondent.organisation.contactDetails.mobile       | 07100{RANDOM}                     |
            | wordingFields.0.key                                 | account balance                   |
            | wordingFields.0.value                               | {SCENARIO_ID}                     |
            | hasOffsiteFee                                       | true                              |
            | caseReference                                       | CASE-{RANDOM}                     |
            | accountNumber                                       | ACC-E7-{RANDOM}                   |
            | notes                                               | Case noted with ref {SCENARIO_ID} |
            | lodgementDate                                       | todayiso                          |
        Then User Verify Response Status Code Should Be "201"
        # Entry 8 - Person applicant + Person respondent with MX99019 (fee-bearing)
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                         | null                                |
            | applicationCode                               | MX99019                             |
            | applicant.person.name.title                   | Mr                                  |
            | applicant.person.name.lastName                | Hughes {SCENARIO_ID}                |
            | applicant.person.name.firstName               | Daniel                              |
            | applicant.person.name.middleName              | Paul                                |
            | applicant.person.contactDetails.addressLine1  | {SCENARIO_ID} Bridge Street         |
            | applicant.person.contactDetails.addressLine2  | Cardiff                             |
            | applicant.person.contactDetails.addressLine3  | Wales                               |
            | applicant.person.contactDetails.addressLine4  | United Kingdom                      |
            | applicant.person.contactDetails.postcode      | CF10 1AA                            |
            | applicant.person.contactDetails.phone         | 029{RANDOM}11111                    |
            | applicant.person.contactDetails.mobile        | 07900{RANDOM}111                    |
            | applicant.person.contactDetails.email         | applicant{SCENARIO_ID}@example.com  |
            | respondent.person.name.title                  | Mrs                                 |
            | respondent.person.name.lastName               | Hughes {SCENARIO_ID}                |
            | respondent.person.name.firstName              | Claire                              |
            | respondent.person.contactDetails.addressLine1 | {SCENARIO_ID} Mill Lane             |
            | respondent.person.contactDetails.addressLine2 | Cardiff                             |
            | respondent.person.contactDetails.addressLine3 | Wales                               |
            | respondent.person.contactDetails.addressLine4 | United Kingdom                      |
            | respondent.person.contactDetails.postcode     | CF10 2AA                            |
            | respondent.person.contactDetails.phone        | 029{RANDOM}11111                    |
            | respondent.person.contactDetails.mobile       | 07800{RANDOM}111                    |
            | respondent.person.contactDetails.email        | respondent{SCENARIO_ID}@example.com |
            | respondent.person.dateOfBirth                 | todayiso-28y                        |
            | feeStatuses.0.paymentReference                |                                     |
            | feeStatuses.0.paymentStatus                   | <feeStatusDue>                      |
            | feeStatuses.0.statusDate                      | <feeStatusDate>                     |
            | hasOffsiteFee                                 | false                               |
            | caseReference                                 | CASE-{RANDOM}                       |
            | accountNumber                                 | ACC-E8-{RANDOM}                     |
            | notes                                         | Case noted with ref {SCENARIO_ID}   |
            | lodgementDate                                 | todayiso                            |
        Then User Verify Response Status Code Should Be "201"
        When User Signs In With Microsoft SSO As "<User>"
        When User Searches Application List With:
            | Date         | Time | Description | CourtSearch         | Court   | Status | Other location | CJA | CJASearch |
            | <SearchDate> |      |             | <courtLocationCode> | <Court> |        |                |     |           |
        When User Clicks "Select" Then "Open" Link From Menu In Row Of Table "Lists" With:
            | Date          | Time   | Location | Description   | Entries   | Status   |
            | <DisplayDate> | <Time> | <Court>  | <Description> | <Entries> | <Status> |
        Then User See "Applications" On The Page
        # Verify default sort order - Sequence number ascending
        Then User Should See Table "Entries" Header "Sequence number" Has Sort Order "ascending"
        Then User Should See Table "Entries" Header "Account number" Has Sort Order "none"
        Then User Should See Table "Entries" Header "Applicant" Has Sort Order "none"
        Then User Should See Table "Entries" Header "Respondent" Has Sort Order "none"
        Then User Should See Table "Entries" Header "Postcode" Has Sort Order "none"
        Then User Should See Table "Entries" Header "Title" Has Sort Order "none"
        Then User Should See Table "Entries" Header "Fee" Has Sort Order "none"
        Then User Should See Table "Entries" Header "Resulted" Has Sort Order "none"
        # Verify all 8 rows
        Then User Should See Row In Table "Entries" With Values:
            | Sequence number | Account number  | Applicant                          | Respondent                          | Postcode | Title                                                      | Fee | Resulted |
            | 1               |                 | Test Acme Industries {SCENARIO_ID} | Test Respondent Ltd {SCENARIO_ID}   | BS15 5AA | Appeal to Crown Court                                      | No  |          |
            | 2               | ACC-E2-{RANDOM} | Henry Taylor {SCENARIO_ID}         | Emily Clark {SCENARIO_ID}           | BS15 5AA | Appeal to Crown Court                                      | No  |          |
            | 3               | ACC-E3-{RANDOM} | Sarah Johnson {SCENARIO_ID}        | Greenfield Consulting {SCENARIO_ID} | B1 1AA   | Collection Order - Financial Penalty Account               | No  |          |
            | 4               |                 | Apex Solutions Ltd {SCENARIO_ID}   | John Smith {SCENARIO_ID}            | LS1 1AA  | Appeal to Crown Court                                      | No  |          |
            | 5               | ACC-E5-{RANDOM} | James Brown {SCENARIO_ID}          | Laura Davis {SCENARIO_ID}           | L1 1AA   | Collection Order - Financial Penalty Account               | No  | RTC      |
            | 6               | ACC-E6-{RANDOM} | British Gas Trading Limited        | Robert Wilson {SCENARIO_ID}         | NE1 1AA  | Appeal to Crown Court                                      | No  |          |
            | 7               | ACC-E7-{RANDOM} | Total Gas and Power                | Metro Finance Ltd {SCENARIO_ID}     | EH1 1AA  | Collection Order - Financial Penalty Account               | No  |          |
            | 8               | ACC-E8-{RANDOM} | Daniel Hughes {SCENARIO_ID}        | Claire Hughes {SCENARIO_ID}         | CF10 2AA | Application for order re public health measures (premises) | Yes |          |
        # Sort by each column ascending and verify sort order changes
        When User Clicks On Table Header "Account number" In Table "Entries"
        Then User Should See Table "Entries" Header "Account number" Has Sort Order "ascending"
        Then User Should See Table "Entries" Header "Sequence number" Has Sort Order "none"
        When User Clicks On Table Header "Applicant" In Table "Entries"
        Then User Should See Table "Entries" Header "Applicant" Has Sort Order "ascending"
        Then User Should See Table "Entries" Header "Account number" Has Sort Order "none"
        When User Clicks On Table Header "Respondent" In Table "Entries"
        Then User Should See Table "Entries" Header "Respondent" Has Sort Order "ascending"
        Then User Should See Table "Entries" Header "Applicant" Has Sort Order "none"
        When User Clicks On Table Header "Postcode" In Table "Entries"
        Then User Should See Table "Entries" Header "Postcode" Has Sort Order "ascending"
        Then User Should See Table "Entries" Header "Respondent" Has Sort Order "none"
        When User Clicks On Table Header "Title" In Table "Entries"
        Then User Should See Table "Entries" Header "Title" Has Sort Order "ascending"
        Then User Should See Table "Entries" Header "Postcode" Has Sort Order "none"
        When User Clicks On Table Header "Fee" In Table "Entries"
        Then User Should See Table "Entries" Header "Fee" Has Sort Order "ascending"
        Then User Should See Table "Entries" Header "Title" Has Sort Order "none"
        When User Clicks On Table Header "Resulted" In Table "Entries"
        Then User Should See Table "Entries" Header "Resulted" Has Sort Order "ascending"
        Then User Should See Table "Entries" Header "Fee" Has Sort Order "none"
        # Sort descending by clicking again
        When User Clicks On Table Header "Resulted" In Table "Entries"
        Then User Should See Table "Entries" Header "Resulted" Has Sort Order "descending"
        # Return to default Sequence number ascending
        When User Clicks On Table Header "Sequence number" In Table "Entries"
        Then User Should See Table "Entries" Header "Sequence number" Has Sort Order "ascending"
        Then User Should See The Button "Actions" Is Disabled
        # Select rows 2, 3 and 5 in one step (Select mix of Resulted and Unresulted) and verify only un-resulted are selected for result
        When User Checks The Checkbox In Row Of Table "Entries" With:
            | Sequence number | Account number  | Applicant                   | Respondent                          | Postcode | Title                                        | Fee | Resulted |
            | 2               | ACC-E2-{RANDOM} | Henry Taylor {SCENARIO_ID}  | Emily Clark {SCENARIO_ID}           | BS15 5AA | Appeal to Crown Court                        | No  |          |
            | 3               | ACC-E3-{RANDOM} | Sarah Johnson {SCENARIO_ID} | Greenfield Consulting {SCENARIO_ID} | B1 1AA   | Collection Order - Financial Penalty Account | No  |          |
            | 5               | ACC-E5-{RANDOM} | James Brown {SCENARIO_ID}   | Laura Davis {SCENARIO_ID}           | L1 1AA   | Collection Order - Financial Penalty Account | No  | RTC      |
        Then User Should See The Button "Actions" Is Enabled
        When User Clicks "Actions" Then "Result selected" From Caption Menu In Table "Entries"
        Then User Sees Title of Page Contains "Result applications"
        Then User See "Result applications" On The Page
        # Verify only 2 and 3 are selected which are un-resulted
        Then User Should See Row In Table "Application(s) to result" With Values:
            | Sequence number | Applicant                   | Respondent                          | Application title                            |
            | 2               | Henry Taylor {SCENARIO_ID}  | Emily Clark {SCENARIO_ID}           | Appeal to Crown Court                        |
            | 3               | Sarah Johnson {SCENARIO_ID} | Greenfield Consulting {SCENARIO_ID} | Collection Order - Financial Penalty Account |
        # Warn Alert for applications which have already been resulted (row 5)
        Then User Sees Warning Alert "Application(s) which have already been resulted have been removed"
        Then User Should See The Button "Save changes" Is Disabled
        Then User Selects " " From The Textbox "Result code" Autocomplete By Typing "noresult"
        Then User Verifies "No results found" Is Visible Under The "Result code" Textbox
        # Apply RTC with wording validation, then remove it
        Then User Selects "RTC - Refer to Court" From The Textbox "Result code" Autocomplete By Typing "RTC"
        Then User Should See Summary Card With Title "RTC - Refer to Court"
        Then User Should See Tag "Pending" In Summary Card "RTC - Refer to Court"
        Then User Should See The Link "Remove" In Summary Card "RTC - Refer to Court"
        Then User Clicks The Link "Remove" In Summary Card "RTC - Refer to Court"
        Then User Selects "RTC - Refer to Court" From The Textbox "Result code" Autocomplete By Typing "RTC"
        Then User Should See "Wording" In Summary Card "RTC - Refer to Court"
        Then User Should See "Referred for full court hearing on" In Summary Card "RTC - Refer to Court"
        When User Clicks On The "Save changes" Button
        Then User Sees Validation Error Banner "There is a problem Enter a value for “Date” in the result wording section Enter a value for “Courthouse” in the result wording section"
        Then User Verifies The "RTC - Refer to Court" Summary Card Has Textbox With Placeholder "Enter a Date" And Enters "01/04/2026"
        When User Clicks On The "Save changes" Button
        Then User Sees Validation Error Banner "There is a problem Enter a value for “Courthouse” in the result wording section"
        Then User Verifies The "RTC - Refer to Court" Summary Card Has Textbox With Placeholder "Enter a Courthouse" And Enters "Bristol Crown Court"
        Then User Selects "PROA - Production Order (to allow access)" From The Textbox "Result code" Autocomplete By Typing "PROA"
        Then User Should See Summary Card With Title "PROA - Production Order (to allow access)"
        Then User Should See Tag "Pending" In Summary Card "PROA - Production Order (to allow access)"
        Then User Should See The Link "Remove" In Summary Card "PROA - Production Order (to allow access)"
        Then User Should See "Wording" In Summary Card "PROA - Production Order (to allow access)"
        Then User Should See "Production Order made for access to be allowed to material within" In Summary Card "PROA - Production Order (to allow access)"
        Then User Verifies The "PROA - Production Order (to allow access)" Summary Card Has Textbox With Placeholder "Enter a Number of days" And Enters "30"
        Then User Selects "COST - Costs granted" From The Textbox "Result code" Autocomplete By Typing "COST"
        Then User Should See Summary Card With Title "COST - Costs granted"
        Then User Should See Tag "Pending" In Summary Card "COST - Costs granted"
        Then User Should See The Link "Remove" In Summary Card "COST - Costs granted"
        Then User Should See "Wording" In Summary Card "COST - Costs granted"
        Then User Should See "Application for costs granted in the sum of" In Summary Card "COST - Costs granted"
        Then User Verifies The "COST - Costs granted" Summary Card Has Textbox With Placeholder "Enter a Amount of costs" And Enters "500"
        When User Starts Listening For Bulk Result Submission
        When User Clicks On The "Save changes" Button
        Then User Sees Success Banner "Result codes applied successfully" Containing "Result code(s) 'RTC, PROA, COST' applied successfully to application list entries"
        #  # Result Wording - Timestamp - RTC
        Then User Stores Updated Date Time For Result "RTC" From Bulk Result Submission As "proaUpdatedDateTimeRTC"
        Then User Verifies The Local Updated Date And Time In Summary Card "RTC - Refer to Court" From Alias "proaUpdatedDateTimeRTC"
        Then User Should See Tag "Existing" In Summary Card "RTC - Refer to Court"
        # Result Wording - Timestamp - PROA
        Then User Stores Updated Date Time For Result "PROA" From Bulk Result Submission As "proaUpdatedDateTimePROA"
        Then User Verifies The Local Updated Date And Time In Summary Card "PROA - Production Order (to allow access)" From Alias "proaUpdatedDateTimePROA"
        Then User Should See Tag "Existing" In Summary Card "PROA - Production Order (to allow access)"
        # Result Wording - Timestamp - COST
        Then User Stores Updated Date Time For Result "COST" From Bulk Result Submission As "proaUpdatedDateTimeCOST"
        Then User Verifies The Local Updated Date And Time In Summary Card "COST - Costs granted" From Alias "proaUpdatedDateTimeCOST"
        Then User Should See Tag "Existing" In Summary Card "COST - Costs granted"
        When User Starts Listening For Application List Entries Load
        Then User Clicks On The Breadcrumb Link "Applications list details"
        Then User Waits For Application List Entries Load
        # Verify rows 2, 3 have RTC, PROA and COST applied; row 5 retains pre-existing RTC; rows 1, 4, 6, 7, 8 unchanged
        Then User Should See Row In Table "Entries" With Values:
            | Sequence number | Account number  | Applicant                   | Respondent                          | Postcode | Title                                        | Fee | Resulted        |
            | 2               | ACC-E2-{RANDOM} | Henry Taylor {SCENARIO_ID}  | Emily Clark {SCENARIO_ID}           | BS15 5AA | Appeal to Crown Court                        | No  | RTC, PROA, COST |
            | 3               | ACC-E3-{RANDOM} | Sarah Johnson {SCENARIO_ID} | Greenfield Consulting {SCENARIO_ID} | B1 1AA   | Collection Order - Financial Penalty Account | No  | RTC, PROA, COST |
            | 5               | ACC-E5-{RANDOM} | James Brown {SCENARIO_ID}   | Laura Davis {SCENARIO_ID}           | L1 1AA   | Collection Order - Financial Penalty Account | No  | RTC             |
        # Select Only Resulted Rows and attempt to result again, should be blocked
        When User Checks The Checkbox In Row Of Table "Entries" With:
            | Sequence number | Account number  | Applicant                   | Respondent                          | Postcode | Title                                        | Fee | Resulted        |
            | 2               | ACC-E2-{RANDOM} | Henry Taylor {SCENARIO_ID}  | Emily Clark {SCENARIO_ID}           | BS15 5AA | Appeal to Crown Court                        | No  | RTC, PROA, COST |
            | 3               | ACC-E3-{RANDOM} | Sarah Johnson {SCENARIO_ID} | Greenfield Consulting {SCENARIO_ID} | B1 1AA   | Collection Order - Financial Penalty Account | No  | RTC, PROA, COST |
            | 5               | ACC-E5-{RANDOM} | James Brown {SCENARIO_ID}   | Laura Davis {SCENARIO_ID}           | L1 1AA   | Collection Order - Financial Penalty Account | No  | RTC             |
        Then User Should See The Button "Actions" Is Enabled
        When User Clicks "Actions" Then "Result selected" From Caption Menu In Table "Entries"
        Then User Sees Validation Error Banner "There is a problem Cannot result application(s) that have already been resulted"
        When User Starts Listening For Application List Entries Load
        When User Refreshes The Page
        Then User Waits For Application List Entries Load
        # Select Only Unresulted Rows and attempt to result
        When User Checks The Checkbox In Row Of Table "Entries" With:
            | Sequence number | Account number  | Applicant                          | Respondent                        | Postcode | Title                                                      | Fee | Resulted |
            | 1               |                 | Test Acme Industries {SCENARIO_ID} | Test Respondent Ltd {SCENARIO_ID} | BS15 5AA | Appeal to Crown Court                                      | No  |          |
            | 4               |                 | Apex Solutions Ltd {SCENARIO_ID}   | John Smith {SCENARIO_ID}          | LS1 1AA  | Appeal to Crown Court                                      | No  |          |
            | 6               | ACC-E6-{RANDOM} | British Gas Trading Limited        | Robert Wilson {SCENARIO_ID}       | NE1 1AA  | Appeal to Crown Court                                      | No  |          |
            | 7               | ACC-E7-{RANDOM} | Total Gas and Power                | Metro Finance Ltd {SCENARIO_ID}   | EH1 1AA  | Collection Order - Financial Penalty Account               | No  |          |
            | 8               | ACC-E8-{RANDOM} | Daniel Hughes {SCENARIO_ID}        | Claire Hughes {SCENARIO_ID}       | CF10 2AA | Application for order re public health measures (premises) | Yes |          |
        Then User Should See The Button "Actions" Is Enabled
        When User Clicks "Actions" Then "Result selected" From Caption Menu In Table "Entries"
        Then User Sees Title of Page Contains "Result applications"
        Then User See "Result applications" On The Page
        Then User Should See Row In Table "Application(s) to result" With Values:
            | Sequence number | Applicant                          | Respondent                        | Application title                                          |
            | 1               | Test Acme Industries {SCENARIO_ID} | Test Respondent Ltd {SCENARIO_ID} | Appeal to Crown Court                                      |
            | 4               | Apex Solutions Ltd {SCENARIO_ID}   | John Smith {SCENARIO_ID}          | Appeal to Crown Court                                      |
            | 6               | British Gas Trading Limited        | Robert Wilson {SCENARIO_ID}       | Appeal to Crown Court                                      |
            | 7               | Total Gas and Power                | Metro Finance Ltd {SCENARIO_ID}   | Collection Order - Financial Penalty Account               |
            | 8               | Daniel Hughes {SCENARIO_ID}        | Claire Hughes {SCENARIO_ID}       | Application for order re public health measures (premises) |
        Then User Selects "RTC - Refer to Court" From The Textbox "Result code" Autocomplete By Typing "RTC"
        Then User Verifies The "RTC - Refer to Court" Summary Card Has Textbox With Placeholder "Enter a Date" And Enters "01/04/2026"
        Then User Verifies The "RTC - Refer to Court" Summary Card Has Textbox With Placeholder "Enter a Courthouse" And Enters "Bristol Crown Court"
        When User Starts Listening For Bulk Result Submission
        When User Clicks On The "Save changes" Button
        Then User Sees Success Banner "Result codes applied successfully" Containing "Result code(s) 'RTC' applied successfully to application list entries"
        # Verify Resulted Date Time
        Then User Stores Updated Date Time For Result "RTC" From Bulk Result Submission As "proaUpdatedDateTime"
        Then User Verifies The Local Updated Date And Time In Summary Card "RTC - Refer to Court" From Alias "proaUpdatedDateTime"
        # Back to Applications List Details tab
        When User Starts Listening For Application List Entries Load
        Then User Clicks On The Breadcrumb Link "Applications list details"
        Then User Waits For Application List Entries Load
        Then User Should See Row In Table "Entries" With Values:
            | Sequence number | Account number  | Applicant                          | Respondent                        | Postcode | Title                                                      | Fee | Resulted |
            | 1               |                 | Test Acme Industries {SCENARIO_ID} | Test Respondent Ltd {SCENARIO_ID} | BS15 5AA | Appeal to Crown Court                                      | No  | RTC      |
            | 4               |                 | Apex Solutions Ltd {SCENARIO_ID}   | John Smith {SCENARIO_ID}          | LS1 1AA  | Appeal to Crown Court                                      | No  | RTC      |
            | 6               | ACC-E6-{RANDOM} | British Gas Trading Limited        | Robert Wilson {SCENARIO_ID}       | NE1 1AA  | Appeal to Crown Court                                      | No  | RTC      |
            | 7               | ACC-E7-{RANDOM} | Total Gas and Power                | Metro Finance Ltd {SCENARIO_ID}   | EH1 1AA  | Collection Order - Financial Penalty Account               | No  | RTC      |
            | 8               | ACC-E8-{RANDOM} | Daniel Hughes {SCENARIO_ID}        | Claire Hughes {SCENARIO_ID}       | CF10 2AA | Application for order re public health measures (premises) | Yes | RTC      |
        # Application List Cleanup
        When User Makes DELETE API Request To "/application-lists/:listId"
        Then User Verify Response Status Code Should Be "204"
        Examples:
            | User  | APIDate  | Time           | Status | Description                                  | courtLocationCode | SearchDate | DisplayDate  | Entries | Court                     | feeStatusDue | feeStatusDate |
            | user2 | todayiso | timenowhhmm-3h | OPEN   | Applications to review at Test_{SCENARIO_ID} | BCC026            | today      | todayDisplay | 8       | Bristol Crown Court Set 3 | DUE          | todayiso      |
