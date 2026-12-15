@regression @ARCPOC-1994
Feature: Individual Application Preview

    Background:
        Given User Authenticates Via API As "user1"
        When User Makes POST API Request To "/application-lists" With Body:
            | date     | time           | status | description                      | durationHours | durationMinutes | courtLocationCode |
            | todayiso | timenowhhmm-2h | OPEN   | Individual preview {SCENARIO_ID} | 2             | 22              | LCCC025           |
        Then User Verify Response Status Code Should Be "201"
        And User Stores Response Body Property "id" As "listId"

        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | applicationCode                               | AP99001                       |
            | applicant.person.name.title                   | Mr                            |
            | applicant.person.name.firstName               | Alex                          |
            | applicant.person.name.lastName                | Taylor {SCENARIO_ID}          |
            | applicant.person.contactDetails.addressLine1  | 12 Example Street             |
            | applicant.person.contactDetails.postcode      | LS1 1AA                       |
            | respondent.person.name.title                  | Ms                            |
            | respondent.person.name.firstName              | Jordan                        |
            | respondent.person.name.lastName               | Clark {SCENARIO_ID}           |
            | respondent.person.contactDetails.addressLine1 | 24 Example Street             |
            | respondent.person.contactDetails.postcode     | LS1 2AA                       |
            | respondent.person.dateOfBirth                 | todayiso-25y                  |
            | wordingFields.0.key                           | Date of Hearing               |
            | wordingFields.0.value                         | today                         |
            | hasOffsiteFee                                 | true                          |
            | accountNumber                                 | ACC-PREV-{RANDOM}             |
            | caseReference                                 | PREV-A-{RANDOM}               |
            | notes                                         | Preview notes A {SCENARIO_ID} |
            | lodgementDate                                 | todayiso                      |
            | officials.0.title                             | Mr                            |
            | officials.0.surname                           | Turner {SCENARIO_ID}          |
            | officials.0.forename                          | Graham                        |
            | officials.0.type                              | MAGISTRATE                    |
        Then User Verify Response Status Code Should Be "201"
        And User Stores Response Body Property "id" As "entryId1"
        When User Makes POST API Request To "/application-lists/:listId/entries/:entryId1/results" With Json Body
            """
            {
                "resultCode": "AUTH"
            }
            """
        Then User Verify Response Status Code Should Be "201"

        When User Makes POST API Request To "/application-lists/:listId/entries" With Object Builder:
            | applicationCode                              | AD99002                       |
            | applicant.person.name.title                  | Mr                            |
            | applicant.person.name.firstName              | Robin                         |
            | applicant.person.name.lastName               | Smith {SCENARIO_ID}           |
            | applicant.person.contactDetails.addressLine1 | 36 Example Street             |
            | applicant.person.contactDetails.postcode     | LS1 3AA                       |
            | feeStatuses.0.paymentReference               | PAY-{RANDOM}                  |
            | feeStatuses.0.paymentStatus                  | PAID                          |
            | feeStatuses.0.statusDate                     | todayiso                      |
            | hasOffsiteFee                                | false                         |
            | accountNumber                                | ACC-PREV-{RANDOM}             |
            | caseReference                                | PREV-B-{RANDOM}               |
            | notes                                        | Preview notes B {SCENARIO_ID} |
            | lodgementDate                                | todayiso                      |
        Then User Verify Response Status Code Should Be "201"
        And User Stores Response Body Property "id" As "entryId2"
        When User Signs In With Microsoft SSO As "user1"

    Scenario: Preview one application from Applications search
        Given User Navigates To The URL "/applications"
        When User Searches Applications With:
            | Date  | Account reference |
            | today | ACC-PREV-{RANDOM} |
        Then User Should See Row In Table "Application list entries" With Values:
            | Applicant                 | Application title           |
            | Alex Taylor {SCENARIO_ID} | Appeal to Crown Court       |
            | Robin Smith {SCENARIO_ID} | Copy documents (electronic) |
        And User Should See The Button "Actions" Is Disabled
        When User Checks The Checkbox In Row Of Table "Application list entries" With:
            | Applicant                 | Application title     |
            | Alex Taylor {SCENARIO_ID} | Appeal to Crown Court |
        Given User Starts Capturing Pop Up Windows
        When User Clicks "Actions" Then "Preview print cont (opens in a new window)" From Caption Menu In Table "Application list entries"
        Then User Should See Pop Up Window URL Contains "/applications/preview?requestId="
        And User Should See Pop Up Window Named "_blank"
        When User Opens The Captured Pop Up Window
        Then User Should See Pop Up Window Heading "Check List Report – Preview"
        And User Should See Pop Up Window With Title "Application List - Check List Report – Preview"
        And User Should See 1 Application In The Pop Up Window
        When User Should See Pop Up Window Contain The Following Values:
            | Date & Time            | todaydisplay timenowhhmm-2h                                                                        |
            | Duration               | 2 Hours, 22 Minutes                                                                                |
            | Location               | Leeds Combined Court Centre Set 3                                                                  |
            | Applicant              | Mr Alex Taylor {SCENARIO_ID}                                                                       |
            | Respondent             | Ms Jordan Clark {SCENARIO_ID}                                                                      |
            | Application            | Application Code: AP99001 Application Title: Appeal to Crown Court                                 |
            | This matter was before | Mr Turner {SCENARIO_ID} Graham MAGISTRATE                                                          |
            | Result                 | Authorised                                                                                         |
            | Notes                  | Preview notes A {SCENARIO_ID} Account Reference: ACC-PREV-{RANDOM} Case Reference: PREV-A-{RANDOM} |
        When User Makes DELETE API Request To "/application-lists/:listId"
        Then User Verify Response Status Code Should Be "204"

    Scenario: Preview one application from the Entries table On Applications list details page
        Given User Navigates To The URL "/applications-list/:listId"
        Then User Should See Row In Table "Entries" With Values:
            | Account number    | Applicant                 | Title                       |
            | ACC-PREV-{RANDOM} | Alex Taylor {SCENARIO_ID} | Appeal to Crown Court       |
            | ACC-PREV-{RANDOM} | Robin Smith {SCENARIO_ID} | Copy documents (electronic) |
        And User Should See The Button "Actions" Is Disabled
        When User Checks The Checkbox In Row Of Table "Entries" With:
            | Account number    | Applicant                 | Title                       |
            | ACC-PREV-{RANDOM} | Robin Smith {SCENARIO_ID} | Copy documents (electronic) |
        Given User Starts Capturing Pop Up Windows
        When User Clicks "Actions" Then "Preview print cont (opens in a new window)" From Caption Menu In Table "Entries"
        Then User Should See Pop Up Window URL Contains "/applications-list/:listId/preview?requestId="
        And User Should See Pop Up Window Named "_blank"
        When User Opens The Captured Pop Up Window
        Then User Should See Pop Up Window Heading "Individual preview {SCENARIO_ID}"
        And User Should See Pop Up Window With Title "Application List - Individual preview {SCENARIO_ID}"
        And User Should See 1 Application In The Pop Up Window
        When User Should See Pop Up Window Contain The Following Values:
            | Applicant   | Mr Robin Smith {SCENARIO_ID}                                                                       |
            | Respondent  | —                                                                                                  |
            | Application | Application Code: AD99002 Application Title: Copy documents (electronic)                           |
            | Result      | —                                                                                                  |
            | Notes       | Preview notes B {SCENARIO_ID} Account Reference: ACC-PREV-{RANDOM} Case Reference: PREV-B-{RANDOM} |
        When User Makes DELETE API Request To "/application-lists/:listId"
        Then User Verify Response Status Code Should Be "204"
