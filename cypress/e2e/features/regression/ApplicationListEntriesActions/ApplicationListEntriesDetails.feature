Feature: Application List Entries Search

    Background: Create an application list with entries for Search testing
        Given User Authenticates Via API As "user2"
        When User Makes POST API Request To "/application-lists" With Body:
            | date     | time           | status | description                                  | courtLocationCode |
            | todayiso | timenowhhmm-3h | OPEN   | Applications to review at Test_{SCENARIO_ID} | BCC026            |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "listId"
        # Entry 1 - Person applicant + Person respondent, no fee, resulted
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                         | null                                |
            | applicationCode                               | AP99001                             |
            | applicant.person.name.title                   | Mr                                  |
            | applicant.person.name.lastName                | Taylor {SCENARIO_ID}                |
            | applicant.person.name.firstName               | Henry                               |
            | applicant.person.contactDetails.addressLine1  | {SCENARIO_ID} King Street           |
            | applicant.person.contactDetails.addressLine2  | Westminster                         |
            | applicant.person.contactDetails.addressLine3  | London                              |
            | applicant.person.contactDetails.postcode      | SW1A 1AA                            |
            | applicant.person.contactDetails.phone         | 01632960001                         |
            | applicant.person.contactDetails.mobile        | 07700900001                         |
            | applicant.person.contactDetails.email         | applicant{SCENARIO_ID}@example.com  |
            | respondent.person.name.title                  | Ms                                  |
            | respondent.person.name.lastName               | Clark {SCENARIO_ID}                 |
            | respondent.person.name.firstName              | Emily                               |
            | respondent.person.contactDetails.addressLine1 | {SCENARIO_ID} Market Road           |
            | respondent.person.contactDetails.addressLine2 | Bristol                             |
            | respondent.person.contactDetails.postcode     | BS15 5AA                            |
            | respondent.person.contactDetails.phone        | 01632960001                         |
            | respondent.person.contactDetails.mobile       | 07700900001                         |
            | respondent.person.contactDetails.email        | respondent{SCENARIO_ID}@example.com |
            | respondent.person.dateOfBirth                 | todayiso-25y                        |
            | wordingFields.0.key                           | Date of Hearing                     |
            | wordingFields.0.value                         | "{SCENARIO_ID}"                     |
            | hasOffsiteFee                                 | false                               |
            | caseReference                                 | CASEE1{RANDOM}                      |
            | accountNumber                                 | ACCSE1{RANDOM}                      |
            | notes                                         | Entry search person person          |
            | lodgementDate                                 | todayiso                            |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "entryId1"
        When User Makes POST API Request To "/application-lists/:listId/entries/:entryId1/results" With Json Body
            """
            {
                "resultCode": "AUTH"
            }
            """
        Then User Verify Response Status Code Should Be "201"
        # Entry 2 - Organisation applicant + Organisation respondent, no fee
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                               | null                                |
            | applicationCode                                     | EF99001                             |
            | applicant.organisation.name                         | Finance Authority {SCENARIO_ID}     |
            | applicant.organisation.contactDetails.addressLine1  | {SCENARIO_ID} Ledger Street         |
            | applicant.organisation.contactDetails.addressLine2  | Manchester                          |
            | applicant.organisation.contactDetails.postcode      | M1 1AA                              |
            | applicant.organisation.contactDetails.phone         | 01632960001                         |
            | applicant.organisation.contactDetails.mobile        | 07700900001                         |
            | applicant.organisation.contactDetails.email         | applicant{SCENARIO_ID}@example.com  |
            | respondent.organisation.name                        | Payment Services Ltd {SCENARIO_ID}  |
            | respondent.organisation.contactDetails.addressLine1 | {SCENARIO_ID} Park Lane             |
            | respondent.organisation.contactDetails.addressLine2 | Birmingham                          |
            | respondent.organisation.contactDetails.postcode     | B1 1AA                              |
            | respondent.organisation.contactDetails.phone        | 01632960001                         |
            | respondent.organisation.contactDetails.mobile       | 07700900001                         |
            | respondent.organisation.contactDetails.email        | respondent{SCENARIO_ID}@example.com |
            | wordingFields.0.key                                 | account balance                     |
            | wordingFields.0.value                               | {SCENARIO_ID}                       |
            | hasOffsiteFee                                       | false                               |
            | caseReference                                       | CASEE2{RANDOM}                      |
            | accountNumber                                       | ACCSE2{RANDOM}                      |
            | notes                                               | Entry search organisation org       |
            | lodgementDate                                       | todayiso                            |
        Then User Verify Response Status Code Should Be "201"
        # Entry 3 - Standard applicant + Person respondent, no fee
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                         | BGAS                                |
            | applicationCode                               | AP99001                             |
            | respondent.person.name.title                  | Mr                                  |
            | respondent.person.name.lastName               | Davies {SCENARIO_ID}                |
            | respondent.person.name.firstName              | Owen                                |
            | respondent.person.contactDetails.addressLine1 | {SCENARIO_ID} Castle Road           |
            | respondent.person.contactDetails.addressLine2 | Leeds                               |
            | respondent.person.contactDetails.postcode     | LS1 1AA                             |
            | respondent.person.contactDetails.phone        | 01632960001                         |
            | respondent.person.contactDetails.mobile       | 07700900001                         |
            | respondent.person.contactDetails.email        | respondent{SCENARIO_ID}@example.com |
            | respondent.person.dateOfBirth                 | todayiso-35y                        |
            | wordingFields.0.key                           | Date of Hearing                     |
            | wordingFields.0.value                         | "{SCENARIO_ID}"                     |
            | hasOffsiteFee                                 | false                               |
            | caseReference                                 | CASEE3{RANDOM}                      |
            | accountNumber                                 | ACCSE3{RANDOM}                      |
            | notes                                         | Entry search standard person        |
            | lodgementDate                                 | todayiso                            |
        Then User Verify Response Status Code Should Be "201"
        # Entry 4 - Person applicant + Organisation respondent, fee required
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                               | null                                |
            | applicationCode                                     | MX99006                             |
            | applicant.person.name.title                         | Mrs                                 |
            | applicant.person.name.lastName                      | Morgan {SCENARIO_ID}                |
            | applicant.person.name.firstName                     | Fiona                               |
            | applicant.person.contactDetails.addressLine1        | {SCENARIO_ID} West Street           |
            | applicant.person.contactDetails.addressLine2        | Leicester                           |
            | applicant.person.contactDetails.postcode            | LE1 1AA                             |
            | applicant.person.contactDetails.phone               | 01632960001                         |
            | applicant.person.contactDetails.mobile              | 07700900001                         |
            | applicant.person.contactDetails.email               | applicant{SCENARIO_ID}@example.com  |
            | respondent.organisation.name                        | Civic Respondent Ltd {SCENARIO_ID}  |
            | respondent.organisation.contactDetails.addressLine1 | {SCENARIO_ID} Victoria Road         |
            | respondent.organisation.contactDetails.addressLine2 | Cardiff                             |
            | respondent.organisation.contactDetails.postcode     | CF1 1AA                             |
            | respondent.organisation.contactDetails.phone        | 01632960001                         |
            | respondent.organisation.contactDetails.mobile       | 07700900001                         |
            | respondent.organisation.contactDetails.email        | respondent{SCENARIO_ID}@example.com |
            | wordingFields.0.key                                 | Describe Seized Food                |
            | wordingFields.0.value                               | Search sample goods {SCENARIO_ID}   |
            | feeStatuses.0.paymentReference                      |                                     |
            | feeStatuses.0.paymentStatus                         | DUE                                 |
            | feeStatuses.0.statusDate                            | todayiso                            |
            | hasOffsiteFee                                       | false                               |
            | caseReference                                       | CASEE4{RANDOM}                      |
            | accountNumber                                       | ACCSE4{RANDOM}                      |
            | notes                                               | Entry search person org fee         |
            | lodgementDate                                       | todayiso                            |
        Then User Verify Response Status Code Should Be "201"
        # Entry 5 - Organisation applicant + Person respondent, fee required, resulted
        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | standardApplicantCode                              | null                                |
            | applicationCode                                    | MX99006                             |
            | applicant.organisation.name                        | Registry Services {SCENARIO_ID}     |
            | applicant.organisation.contactDetails.addressLine1 | {SCENARIO_ID} Industrial Park       |
            | applicant.organisation.contactDetails.addressLine2 | Newcastle                           |
            | applicant.organisation.contactDetails.postcode     | NE1 1AA                             |
            | applicant.organisation.contactDetails.phone        | 01632960001                         |
            | applicant.organisation.contactDetails.mobile       | 07700900001                         |
            | applicant.organisation.contactDetails.email        | applicant{SCENARIO_ID}@example.com  |
            | respondent.person.name.title                       | Mr                                  |
            | respondent.person.name.lastName                    | Wilson {SCENARIO_ID}                |
            | respondent.person.name.firstName                   | Liam                                |
            | respondent.person.contactDetails.addressLine1      | {SCENARIO_ID} Quayside              |
            | respondent.person.contactDetails.addressLine2      | Newcastle                           |
            | respondent.person.contactDetails.postcode          | NE1 2AA                             |
            | respondent.person.contactDetails.phone             | 01632960001                         |
            | respondent.person.contactDetails.mobile            | 07700900001                         |
            | respondent.person.contactDetails.email             | respondent{SCENARIO_ID}@example.com |
            | respondent.person.dateOfBirth                      | todayiso-44y                        |
            | wordingFields.0.key                                | Describe Seized Food                |
            | wordingFields.0.value                              | Search sample items {SCENARIO_ID}   |
            | feeStatuses.0.paymentReference                     | PAY-E5-{RANDOM}                     |
            | feeStatuses.0.paymentStatus                        | PAID                                |
            | feeStatuses.0.statusDate                           | todayiso                            |
            | hasOffsiteFee                                      | false                               |
            | caseReference                                      | CASEE5{RANDOM}                      |
            | accountNumber                                      | ACCSE5{RANDOM}                      |
            | notes                                              | Entry search org person fee         |
            | lodgementDate                                      | todayiso                            |
        Then User Verify Response Status Code Should Be "201"
        Then User Stores Response Body Property "id" As "entryId5"
        When User Makes POST API Request To "/application-lists/:listId/entries/:entryId5/results" With Json Body
            """
            {
                "resultCode": "AUTH"
            }
            """
        Then User Verify Response Status Code Should Be "201"

    @regression @applicationsList @applicationListEntry @ARCPOC-1246 @ARCPOC-1226 @ARCPOC-1769 @ARCPOC-1971
    Scenario Outline: Application List - Search Entries - Mixed Applicants, Respondents, Fees And Results
        When User Signs In With Microsoft SSO As "<User>"
        Then User Sees Title of Page Contains "Application Lists"
        When User Searches Application List With:
            | Date         | Time | Description | CourtSearch         | Court   | Status | Other location | CJA | CJASearch |
            | <SearchDate> |      |             | <courtLocationCode> | <Court> |        |                |     |           |
        Then User Should See Table "List" Has Sortable Headers "Time, Description, Entries, Status"
        And User Should See Table "List" Header "Date" Is Not Sortable
        And User Should See Table "List" Header "Location" Is Not Sortable
        When User Clicks "Select" Then "Open" Link From Menu In Row Of Table "Lists" With:
            | Date          | Time   | Location | Description   | Entries   | Status   |
            | <DisplayDate> | <Time> | <Court>  | <Description> | <Entries> | <Status> |
        Then User Sees Title of Page Contains "Applications list details"
        Then User See "Applications" On The Page
        Then User Should See Table "Entries" Has Sortable Headers "Sequence number, Account number, Applicant, Respondent, Postcode, Title, Fee, Resulted"
        Then User Should See Row In Table "Entries" With Values:
            | Sequence number | Account number | Applicant                       | Respondent                         | Postcode | Title                                        | Fee | Resulted |
            | 1               | ACCSE1{RANDOM} | Henry Taylor {SCENARIO_ID}      | Emily Clark {SCENARIO_ID}          | BS15 5AA | Appeal for Crown Court                       | No  | AUTH     |
            | 2               | ACCSE2{RANDOM} | Finance Authority {SCENARIO_ID} | Payment Services Ltd {SCENARIO_ID} | B1 1AA   | Collection Order - Financial Penalty Account | No  |          |
            | 3               | ACCSE3{RANDOM} | Innovative Solutions Inc        | Owen Davies {SCENARIO_ID}          | LS1 1AA  | Appeal for Crown Court                       | No  |          |
            | 4               | ACCSE4{RANDOM} | Fiona Morgan {SCENARIO_ID}      | Civic Respondent Ltd {SCENARIO_ID} | CF1 1AA  | Condemnation of Unfit Food                   | Yes |          |
            | 5               | ACCSE5{RANDOM} | Registry Services {SCENARIO_ID} | Liam Wilson {SCENARIO_ID}          | NE1 2AA  | Condemnation of Unfit Food                   | Yes | AUTH     |
        # Search by applicant across person, organisation and standard applicant entries
        When User Searches Application List Entries With:
            | Applicant | Respondent | Respondent postcode | Sequence number | Account number | Application title | Fee | Resulted |
            | Taylor    |            |                     |                 |                |                   |     |          |
        Then User Should See Row In Table "Entries" With Values:
            | Sequence number | Account number | Applicant                  | Respondent                | Postcode | Title                  | Fee | Resulted |
            | 1               | ACCSE1{RANDOM} | Henry Taylor {SCENARIO_ID} | Emily Clark {SCENARIO_ID} | BS15 5AA | Appeal for Crown Court | No  | AUTH     |
        # Search by respondent across organisation and person respondents
        When User Searches Application List Entries With:
            | Applicant | Respondent       | Respondent postcode | Sequence number | Account number | Application title | Fee | Resulted |
            |           | Civic Respondent |                     |                 |                |                   |     |          |
        Then User Should See Row In Table "Entries" With Values:
            | Sequence number | Account number | Applicant                  | Respondent                         | Postcode | Title                      | Fee | Resulted |
            | 4               | ACCSE4{RANDOM} | Fiona Morgan {SCENARIO_ID} | Civic Respondent Ltd {SCENARIO_ID} | CF1 1AA  | Condemnation of Unfit Food | Yes |          |
        # Search by respondent postcode
        When User Searches Application List Entries With:
            | Applicant | Respondent | Respondent postcode | Sequence number | Account number | Application title | Fee | Resulted |
            |           |            | NE1                 |                 |                |                   |     |          |
        Then User Should See Row In Table "Entries" With Values:
            | Sequence number | Account number | Applicant                       | Respondent                | Postcode | Title                      | Fee | Resulted |
            | 5               | ACCSE5{RANDOM} | Registry Services {SCENARIO_ID} | Liam Wilson {SCENARIO_ID} | NE1 2AA  | Condemnation of Unfit Food | Yes | AUTH     |
        # Search fee and resulted filters
        When User Searches Application List Entries With:
            | Applicant | Respondent | Respondent postcode | Sequence number | Account number | Application title | Fee | Resulted |
            |           |            |                     |                 |                | Condemnation      | Yes |          |
        Then User Should See Row In Table "Entries" With Values:
            | Sequence number | Account number | Applicant                       | Respondent                         | Postcode | Title                      | Fee | Resulted |
            | 4               | ACCSE4{RANDOM} | Fiona Morgan {SCENARIO_ID}      | Civic Respondent Ltd {SCENARIO_ID} | CF1 1AA  | Condemnation of Unfit Food | Yes |          |
            | 5               | ACCSE5{RANDOM} | Registry Services {SCENARIO_ID} | Liam Wilson {SCENARIO_ID}          | NE1 2AA  | Condemnation of Unfit Food | Yes | AUTH     |
        Then User Should See Table "Entries" Header "Fee" Is Not Sortable
        Then User Should See Table "Entries" Has Sortable Headers "Sequence number, Account number, Applicant, Respondent, Postcode, Title, Resulted"
        When User Searches Application List Entries With:
            | Applicant | Respondent | Respondent postcode | Sequence number | Account number | Application title | Fee | Resulted |
            |           |            |                     |                 |                |                   |     | AUTH     |
        Then User Should See Row In Table "Entries" With Values:
            | Sequence number | Account number | Applicant                       | Respondent                | Postcode | Title                      | Fee | Resulted |
            | 1               | ACCSE1{RANDOM} | Henry Taylor {SCENARIO_ID}      | Emily Clark {SCENARIO_ID} | BS15 5AA | Appeal for Crown Court     | No  | AUTH     |
            | 5               | ACCSE5{RANDOM} | Registry Services {SCENARIO_ID} | Liam Wilson {SCENARIO_ID} | NE1 2AA  | Condemnation of Unfit Food | Yes | AUTH     |
        # Search with no matching entries
        When User Searches Application List Entries With:
            | Applicant                | Respondent | Respondent postcode | Sequence number | Account number | Application title | Fee | Resulted |
            | Nonexistent{SCENARIO_ID} |            |                     |                 |                |                   |     |          |
        Then User Sees Inline Notification Banner "Important No lists entries found Try again, or create a new list entry"
        When User Clicks On The "Clear search" Button
        # Verify default sort order - Sequence number ascending by default, all others none
        Then User Should See Table "Entries" Header "Sequence number" Has Sort Order "ascending"
        Then User Should See Table "Entries" Header "Account number" Has Sort Order "none"
        Then User Should See Table "Entries" Header "Applicant" Has Sort Order "none"
        Then User Should See Table "Entries" Header "Respondent" Has Sort Order "none"
        Then User Should See Table "Entries" Header "Postcode" Has Sort Order "none"
        Then User Should See Table "Entries" Header "Title" Has Sort Order "none"
        Then User Should See Table "Entries" Header "Fee" Has Sort Order "none"
        Then User Should See Table "Entries" Header "Resulted" Has Sort Order "none"
        # Test Sequence number column - already ascending by default, click once for descending
        When User Clicks On Table Header "Sequence number" In Table "Entries"
        Then User Should See Table "Entries" Header "Sequence number" Has Sort Order "descending"
        Then User Should See Table "Entries" Column "Sequence number" Is Sorted "descending"
        When User Clicks On Table Header "Sequence number" In Table "Entries"
        Then User Should See Table "Entries" Header "Sequence number" Has Sort Order "ascending"
        Then User Should See Table "Entries" Column "Sequence number" Is Sorted "ascending"
        # Test Applicant column
        When User Clicks On Table Header "Applicant" In Table "Entries"
        Then User Should See Table "Entries" Header "Applicant" Has Sort Order "ascending"
        Then User Should See Table "Entries" Column "Applicant" Is Sorted "ascending"
        When User Clicks On Table Header "Applicant" In Table "Entries"
        Then User Should See Table "Entries" Header "Applicant" Has Sort Order "descending"
        Then User Should See Table "Entries" Column "Applicant" Is Sorted "descending"
        # Test Respondent column
        When User Clicks On Table Header "Respondent" In Table "Entries"
        Then User Should See Table "Entries" Header "Respondent" Has Sort Order "ascending"
        Then User Should See Table "Entries" Column "Respondent" Is Sorted "ascending"
        When User Clicks On Table Header "Respondent" In Table "Entries"
        Then User Should See Table "Entries" Header "Respondent" Has Sort Order "descending"
        Then User Should See Table "Entries" Column "Respondent" Is Sorted "descending"
        # Test Postcode column
        When User Clicks On Table Header "Postcode" In Table "Entries"
        Then User Should See Table "Entries" Header "Postcode" Has Sort Order "ascending"
        Then User Should See Table "Entries" Column "Postcode" Is Sorted "ascending"
        When User Clicks On Table Header "Postcode" In Table "Entries"
        Then User Should See Table "Entries" Header "Postcode" Has Sort Order "descending"
        Then User Should See Table "Entries" Column "Postcode" Is Sorted "descending"
        # Test Title column
        When User Clicks On Table Header "Title" In Table "Entries"
        Then User Should See Table "Entries" Header "Title" Has Sort Order "ascending"
        Then User Should See Table "Entries" Column "Title" Is Sorted "ascending"
        When User Clicks On Table Header "Title" In Table "Entries"
        Then User Should See Table "Entries" Header "Title" Has Sort Order "descending"
        Then User Should See Table "Entries" Column "Title" Is Sorted "descending"
        # Test Fee column
        When User Clicks On Table Header "Fee" In Table "Entries"
        Then User Should See Table "Entries" Header "Fee" Has Sort Order "ascending"
        Then User Should See Table "Entries" Column "Fee" Is Sorted "ascending"
        When User Clicks On Table Header "Fee" In Table "Entries"
        Then User Should See Table "Entries" Header "Fee" Has Sort Order "descending"
        Then User Should See Table "Entries" Column "Fee" Is Sorted "descending"
        # Test Resulted column
        When User Clicks On Table Header "Resulted" In Table "Entries"
        Then User Should See Table "Entries" Header "Resulted" Has Sort Order "ascending"
        Then User Should See Table "Entries" Column "Resulted" Is Sorted "ascending"
        When User Clicks On Table Header "Resulted" In Table "Entries"
        Then User Should See Table "Entries" Header "Resulted" Has Sort Order "descending"
        Then User Should See Table "Entries" Column "Resulted" Is Sorted "descending"
        # Test Account number column
        When User Clicks On Table Header "Account number" In Table "Entries"
        Then User Should See Table "Entries" Header "Account number" Has Sort Order "ascending"
        Then User Should See Table "Entries" Column "Account number" Is Sorted "ascending"
        When User Clicks On Table Header "Account number" In Table "Entries"
        Then User Should See Table "Entries" Header "Account number" Has Sort Order "descending"
        Then User Should See Table "Entries" Column "Account number" Is Sorted "descending"
        # Application List Cleanup
        When User Makes DELETE API Request To "/application-lists/:listId"
        Then User Verify Response Status Code Should Be "204"
        Examples:
            | User  | APIDate  | Time           | Status | Description                                  | courtLocationCode | SearchDate | DisplayDate  | Entries | Court                     |
            | user2 | todayiso | timenowhhmm-3h | OPEN   | Applications to review at Test_{SCENARIO_ID} | BCC026            | today      | todayDisplay | 5       | Bristol Crown Court Set 3 |

    @regression @applicationListEntry @ARCPOC-1930 @ARCPOC-1971
    Scenario Outline: Search By Application Title On Application List Details, results found
        When User Signs In With Microsoft SSO As "<User>"
        When User Searches Application List With:
            | Date         | Time | Description | CourtSearch   | Court   | Status | Other location | CJA | CJASearch |
            | <SearchDate> |      |             | <CourtSearch> | <Court> |        |                |     |           |
        Then User Should See Table "List" Has Sortable Headers "Time, Description, Entries, Status"
        And User Should See Table "List" Header "Date" Is Not Sortable
        And User Should See Table "List" Header "Location" Is Not Sortable
        When User Clicks "Select" Then "Open" Link From Menu In Row Of Table "Lists" With:
            | Date          | Time   | Location | Description   | Entries   | Status   |
            | <DisplayDate> | <Time> | <Court>  | <Description> | <Entries> | <Status> |
        Then User Sees Title of Page Contains "Applications list details"
        Then User See "Applications" On The Page
        When User Toggles The Accordion "Advanced search"
        Then User Selects "<OptionTextApplicationTitle>" From The Textbox "Application title" Autocomplete By Typing "<SearchTextApptitle>"
        When User Clicks On The "Search" Button
        Then User Should See Table "Entries" Has Sortable Headers "Sequence number, Account number, Applicant, Respondent, Postcode, Title, Fee, Resulted"
        Then User Should See Row In Table "Entries" With Values:
            | Sequence number | Account number | Applicant                       | Respondent                         | Postcode | Title                      | Fee | Resulted |
            | 4               | ACCSE4{RANDOM} | Fiona Morgan {SCENARIO_ID}      | Civic Respondent Ltd {SCENARIO_ID} | CF1 1AA  | Condemnation of Unfit Food | Yes |          |
            | 5               | ACCSE5{RANDOM} | Registry Services {SCENARIO_ID} | Liam Wilson {SCENARIO_ID}          | NE1 2AA  | Condemnation of Unfit Food | Yes | AUTH     |

        Examples:
            | User  | SearchDate | DisplayDate  | Court                     | CourtSearch | Time           | Entries | Status | Description                                  | OptionTextApplicationTitle | SearchTextApptitle         |
            | user2 | today      | todayDisplay | Bristol Crown Court Set 3 | BCC026      | timenowhhmm-3h | 5       | OPEN   | Applications to review at Test_{SCENARIO_ID} | Unfit                      | Condemnation of Unfit Food |

    @regression @applicationListEntry @ARCPOC-1930 @ARCPOC-1971
    Scenario Outline: Search By Application Title On Application List Details, no results found
        When User Signs In With Microsoft SSO As "user1"
        When User Searches Application List With:
            | Date         | Time | Description | CourtSearch   | Court   | Status | Other location | CJA | CJASearch |
            | <SearchDate> |      |             | <CourtSearch> | <Court> |        |                |     |           |
        Then User Should See Table "List" Has Sortable Headers "Time, Description, Entries, Status"
        And User Should See Table "List" Header "Date" Is Not Sortable
        And User Should See Table "List" Header "Location" Is Not Sortable
        When User Clicks "Select" Then "Open" Link From Menu In Row Of Table "Lists" With:
            | Date          | Time   | Location | Description   | Entries   | Status   |
            | <DisplayDate> | <Time> | <Court>  | <Description> | <Entries> | <Status> |
        Then User Sees Title of Page Contains "Applications list details"
        Then User See "Applications" On The Page
        When User Toggles The Accordion "Advanced search"
        Then User Selects "<OptionTextApplicationTitle>" From The Textbox "Application title" Autocomplete By Typing "<SearchTextAppTitle>"
        Then User Verifies "<Validation>" Is Visible Under The "Application title" Textbox
        When User Clicks On The "Search" Button
        Then User Sees Inline Notification Banner "Important No lists entries found Try again, or create a new list entry"
        Examples:
            | User  | OptionTextApplicationTitle | SearchTextAppTitle | Validation       | SearchDate | DisplayDate  | Court                     | CourtSearch | Time           | Entries | Status | Description                                  |
            | user2 |                            | Unfits             | No results found | today      | todayDisplay | Bristol Crown Court Set 3 | BCC026      | timenowhhmm-3h | 5       | OPEN   | Applications to review at Test_{SCENARIO_ID} |