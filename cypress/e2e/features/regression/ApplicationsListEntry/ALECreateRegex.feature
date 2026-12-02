Feature: Applications List Entry Create Regex Validations

  #  Regex Validations
  @ARCPOC-222 @ARCPOC-1107 @ARCPOC-1282 @ARCPOC-1209 @ARCPOC-1241 @ARCPOC-1238 @ARCPOC-1302 @ARCPOC-1319 @ARCPOC-1793 @ARCPOC-1971 @SC1
  Scenario Outline: Create an ALE With Regex Validations where Applicant = Person and Respondent = Person, using an Application Code with Fee Required = Y and Respondent Required = Y
    Given User Authenticates Via API As "<User>"
    # Create Application List
    When User Makes POST API Request To "/application-lists" With Body:
      | date     | time   | status   | description   | durationHours | durationMinutes | courtLocationCode |
      | todayiso | <Time> | <Status> | <Description> | 2             | 22              | LCCC065           |
    Then User Verify Response Status Code Should Be "201"
    Then User Stores Response Body Property "id" As "listId"
    When User Signs In With Microsoft SSO As "<User>"
    # Search Created Application List
    When User Searches Application List With:
      | Date         | Time | List description | CourtSearch | Court | Select list status | Other location description | Criminal justice area | CJASearch |
      | <SearchDate> |      |                  |             |       | <Status>           |                            |                       |           |
    When User Clicks "<SelectButtonText>" Then "<ButtonName>" Link From Menu In Row Of Table "<TableName>" With:
      | Date          | Time   | Location | Description   | Entries   | Status   |
      | <DisplayDate> | <Time> | <Court>  | <Description> | <Entries> | <Status> |
    ## Create Application under Application List
    Then User Clicks On The Link "Create application"
    Then User Sees Title of Page Contains "Create new entry"
    When User Clicks On The "Show all sections" Button
    Then User Should See The Button "Hide all sections"
    # Applicant Details
    When User Fills In The Applicant Details
      | Select applicant type | Person |
      | Select title          | Mr     |
      | First name            |        |
      | Middle name(s)        |        |
      | Surname               |        |
      | Address line 1        |        |
      | Address line 2        |        |
      | Town or city          |        |
      | County or region      |        |
      | Post town             |        |
      | Postcode              |        |
      | Phone number          |        |
      | Mobile number         |        |
      | Email address         |        |
    When User Clicks On The "Create entry" Button
    Then User Sees Validation Error Banner "There is a problem Enter an application code Enter applicant first name Enter applicant last name Enter applicant address line 1"
    When User Fills In The Applicant Details
      | Select applicant type | Person                                                                                                |
      | Select title          | Mr                                                                                                    |
      | First name            | MvVh@&Jwx1tF08W%*9PtbD3a@j&zXbkdCVN!+6hU@KtSw=NrvHFn3UVcCAfPczq#q=+RQ7zQwo%cVC@*dxdf08!xOJn2*=AtV*zda |
      | Middle name(s)        | MvVh@&Jwx1tF08W%*9PtbD3a@j&zXbkdCVN!+6hU@KtSw=NrvHFn3UVcCAfPczq#q=+RQ7zQwo%cVC@*dxdf08!xOJn2*=AtV*zds |
      | Surname               | MvVh@&Jwx1tF08W%*9PtbD3a@j&zXbkdCVN!+6hU@KtSw=NrvHFn3UVcCAfPczq#q=+RQ7zQwo%cVC@*dxdf08!xOJn2*=AtV*zdw |
      | Address line 1        | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v3                                                                  |
      | Address line 2        | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v3                                                                  |
      | Town or city          | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v3                                                                  |
      | County or region      | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v3                                                                  |
      | Post town             | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v3                                                                  |
      | Postcode              | CIKMOV 1AA                                                                                            |
      | Phone number          | 12345678901234567890                                                                                  |
      | Mobile number         | 12345678901234567890                                                                                  |
      | Email address         | invalid-email-address-format@.com                                                                     |
    When User Clicks On The "Create entry" Button
    # @Bug ARCPOC-1269 is raised for the below statement as validation error message is not displayed
    Then User Sees Validation Error Banner "There is a problem Enter an application code First name must be 100 characters or fewer Middle names must be 100 characters or fewer Last name must be 100 characters or fewer Address line 1 must be 35 characters or fewer Address line 2 must be 35 characters or fewer Town or city must be 35 characters or fewer County or region must be 35 characters or fewer Post town must be 35 characters or fewer Enter a valid UK postcode Enter a valid UK telephone number Enter a valid UK mobile number Enter an email address in the correct format"
    When User Fills In The Applicant Details
      | Select applicant type | Person                                                                                               |
      | Select title          | Mr                                                                                                   |
      | First name            | MvVh@&Jwx1tF08W%*9PtbD3a@j&zXbkdCVN!+6hU@KtSw=NrvHFn3UVcCAfPczq#q=+RQ7zQwo%cVC@*dxdf08!xOJn2*=AtV*zd |
      | Middle name(s)        | MvVh@&Jwx1tF08W%*9PtbD3a@j&zXbkdCVN!+6hU@KtSw=NrvHFn3UVcCAfPczq#q=+RQ7zQwo%cVC@*dxdf08!xOJn2*=AtV*zd |
      | Surname               | MvVh@&Jwx1tF08W%*9PtbD3a@j&zXbkdCVN!+6hU@KtSw=NrvHFn3UVcCAfPczq#q=+RQ7zQwo%cVC@*dxdf08!xOJn2*=AtV*zd |
      | Address line 1        | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | Address line 2        | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | Town or city          | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | County or region      | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | Post town             | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | Postcode              | SW1A 2AA                                                                                             |
      | Phone number          | 020 7946 0000                                                                                        |
      | Mobile number         | 07123 456789                                                                                         |
      | Email address         | test@example.com                                                                                     |
    # Application Codes
    Then User Enters "CT99002A" Into The Textbox "Application code" In The Accordion "Application Codes"
    When User Clicks On The "Search" Button In The Accordion "Application Codes"
    Then User Sees Information Alert "No application codes found Try different filters, or retry the search."
    Then User Enters "MX99006" Into The Textbox "Application code" In The Accordion "Application Codes"
    When User Clicks On The "Search" Button In The Accordion "Application Codes"
    Then User Verifies Table "Codes" Has Sortable Headers "Code, Title, Bulk, Fee required" In The Accordion "Application Codes"
    Then User Clicks "Add code" Button In Row Of Table "Codes" In The Accordion "Application Codes"
      | Code    | Title              | Bulk | Fee required |
      | MX99006 | <ApplicationTitle> | No   | Yes          |
    Then User Verifies The "Application Title" Textbox Has Value "<ApplicationTitle>"
    Then User Verifies The Date field "Lodgement date" Has Value "<SearchDate>"
    # Wording Details
    Then User Verifies The "Wording" Accordion Has Value "<WordingText>"
    When User Clicks On The "Apply wording" Button In The Accordion "Wording"
    Then User Sees Validation Error Banner "There is a problem Enter a value for “Describe Seized Food” in the wording section"
    Then User Verifies The "Wording" Accordion Has textbox with placeholder "<placeholder>" and Enters "(ctgn sürrreartcée.sstegl( lmamaeceegScerttpaN( )e -))t,eanoce)erc e(v.etth. abthubienr sa,to,)rtqwer"
    # (Bug raised ARCPOC-1230/ARCPOC-1205/AARCPOC-1253 for below statement)
    When User Clicks On The "Apply wording" Button In The Accordion "Wording"
    Then User Sees Validation Error Banner "There is a problem Describe Seized Food in the wording section must be 100 characters or fewer"
    Then User Verifies The "Wording" Accordion Has textbox with placeholder "<placeholder>" and Enters "<WordingValue>"
    When User Clicks On The "Apply wording" Button In The Accordion "Wording"
    Then User Sees Success Alert "Wording applied to this entry. Save the entry to keep these changes."
    # Respondent Details Validations
    When User Fills In The Respondent Details
      | Select type      | Person |
      | Select title     | Mr     |
      | First name       |        |
      | Middle name(s)   |        |
      | Surname          |        |
      | Date of birth    |        |
      | Address line 1   |        |
      | Address line 2   |        |
      | Town or city     |        |
      | County or region |        |
      | Post town        |        |
      | Postcode         |        |
      | Phone number     |        |
      | Mobile number    |        |
      | Email address    |        |
    When User Clicks On The "Create entry" Button
    Then User Sees Validation Error Banner "There is a problem Select a fee status Enter a valid status date Enter respondent first name Enter respondent last name Enter respondent address line 1"
    When User Fills In The Respondent Details
      | Select type      | Person                                                                                                |
      | Select title     | Mr                                                                                                    |
      | First name       | MvVh@&Jwx1tF08W%*9PtbD3a@j&zXbkdCVN!+6hU@KtSw=NrvHFn3UVcCAfPczq#q=+RQ7zQwo%cVC@*dxdf08!xOJn2*=AtV*zda |
      | Middle name(s)   | MvVh@&Jwx1tF08W%*9PtbD3a@j&zXbkdCVN!+6hU@KtSw=NrvHFn3UVcCAfPczq#q=+RQ7zQwo%cVC@*dxdf08!xOJn2*=AtV*zda |
      | Surname          | MvVh@&Jwx1tF08W%*9PtbD3a@j&zXbkdCVN!+6hU@KtSw=NrvHFn3UVcCAfPczq#q=+RQ7zQwo%cVC@*dxdf08!xOJn2*=AtV*zda |
      | Date of birth    | tomorrow                                                                                              |
      | Address line 1   | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v3                                                                  |
      | Address line 2   | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v3                                                                  |
      | Town or city     | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v3                                                                  |
      | County or region | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v3                                                                  |
      | Post town        | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v3                                                                  |
      | Postcode         | CIKMOV 1AA                                                                                            |
      | Phone number     | 12345678901234567890                                                                                  |
      | Mobile number    | 12345678901234567890                                                                                  |
      | Email address    | invalid-email-address-format@.com                                                                     |
    When User Clicks On The "Create entry" Button
    Then User Sees Validation Error Banner "There is a problem Select a fee status Enter a valid status date Date must be in the past First name must be 100 characters or fewer Middle names must be 100 characters or fewer Last name must be 100 characters or fewer Address line 1 must be 35 characters or fewer Address line 2 must be 35 characters or fewer Town or city must be 35 characters or fewer County or region must be 35 characters or fewer Post town must be 35 characters or fewer Enter a valid UK postcode Enter a valid UK telephone number Enter a valid UK mobile number Enter an email address in the correct format"
    # Bug ARCPOC-1302
    When User Fills In The Respondent Details
      | Select type      | Person                                                                                               |
      | Select title     | Mr                                                                                                   |
      | First name       | MvVh@&Jwx1tF08W%*9PtbD3a@j&zXbkdCVN!+6hU@KtSw=NrvHFn3UVcCAfPczq#q=+RQ7zQwo%cVC@*dxdf08!xOJn2*=AtV*zd |
      | Middle name(s)   | MvVh@&Jwx1tF08W%*9PtbD3a@j&zXbkdCVN!+6hU@KtSw=NrvHFn3UVcCAfPczq#q=+RQ7zQwo%cVC@*dxdf08!xOJn2*=AtV*zd |
      | Surname          | MvVh@&Jwx1tF08W%*9PtbD3a@j&zXbkdCVN!+6hU@KtSw=NrvHFn3UVcCAfPczq#q=+RQ7zQwo%cVC@*dxdf08!xOJn2*=AtV*zd |
      | Date of birth    | today                                                                                                |
      | Address line 1   | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | Address line 2   | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | Town or city     | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | County or region | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | Post town        | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | Postcode         | SW1A 2AA                                                                                             |
      | Phone number     | 020 7946 0000                                                                                        |
      | Mobile number    | 07123 456789                                                                                         |
      | Email address    | 1Bx0a@example.com                                                                                    |
    When User Clicks On The "Create entry" Button
    Then User Sees Validation Error Banner "There is a problem Select a fee status Enter a valid status date Date must be in the past"
    When User Fills In The Respondent Details
      | Select type      | Person                                                                                               |
      | Select title     | Mr                                                                                                   |
      | First name       | MvVh@&Jwx1tF08W%*9PtbD3a@j&zXbkdCVN!+6hU@KtSw=NrvHFn3UVcCAfPczq#q=+RQ7zQwo%cVC@*dxdf08!xOJn2*=AtV*zd |
      | Middle name(s)   | MvVh@&Jwx1tF08W%*9PtbD3a@j&zXbkdCVN!+6hU@KtSw=NrvHFn3UVcCAfPczq#q=+RQ7zQwo%cVC@*dxdf08!xOJn2*=AtV*zd |
      | Surname          | MvVh@&Jwx1tF08W%*9PtbD3a@j&zXbkdCVN!+6hU@KtSw=NrvHFn3UVcCAfPczq#q=+RQ7zQwo%cVC@*dxdf08!xOJn2*=AtV*zd |
      | Date of birth    | <DOB>                                                                                                |
      | Address line 1   | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | Address line 2   | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | Town or city     | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | County or region | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | Post town        | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | Postcode         | SW1A 2AA                                                                                             |
      | Phone number     | 020 7946 0000                                                                                        |
      | Mobile number    | 07123 456789                                                                                         |
      | Email address    | 1Bx0a@example.com                                                                                    |
    When User Clicks On The "Create entry" Button
    # Civil Fee Validation
    Then User Sees Validation Error Banner "There is a problem Select a fee status Enter a valid status date"
    Then User Selects "Due" From The Dropdown "Fee status" In The Accordion "Civil fee"
    Then User Enters "31/13/2048" Into The Date Field "Status date" In The Accordion "Civil fee"
    Then User Enters "PAY-12345-12345-12345" Into The Textbox "Payment reference" In The Accordion "Civil fee"
    When User Clicks On The "Add fee details" Button In The Accordion "Civil fee"
    Then User Sees Validation Error Banner "There is a problem Enter a valid status date A payment reference cannot be supplied when fee status is DUE"
    Then User Selects "Undertaken" From The Dropdown "Fee status" In The Accordion "Civil fee"
    Then User Enters "tomorrow" Into The Date Field "Status date" In The Accordion "Civil fee"
    Then User Enters "Pay-12345-12345" Into The Textbox "Payment reference" In The Accordion "Civil fee"
    When User Clicks On The "Add fee details" Button In The Accordion "Civil fee"
    Then User Sees Validation Error Banner "There is a problem Enter a valid status date"
    Then User Enters "<SearchDate>" Into The Date Field "Status date" In The Accordion "Civil fee"
    When User Clicks On The "Add fee details" Button In The Accordion "Civil fee"
    Then User Clicks "Change" Link In Row Of Table "Current fee statuses table" In The Accordion "Civil fee"
      #  1st Civil Fee Entry Validations
      | Fee Status | Status Date  | Payment Ref     |
      | UNDERTAKEN | todaydisplay | Pay-12345-12345 |
    Then User Sees Page Heading "Change payment reference"
    Then User Should See Summary List Row With Key "Status" And Value "UNDERTAKEN"
    Then User Should See Summary List Row With Key "Status date" And Value "<DisplayDate>"
    Then User Verifies The "Payment reference" Textbox Has Value "Pay-12345-12345"
    Then User Enters "Pay-12345-12345" Into The "Payment reference" Textbox
    When User Clicks On The "Save" Button
    # Verify Wording Success Banner and Wording Value retained after saving payment reference
    Then User Verifies Textbox With Placeholder "<placeholder>" Contains "<WordingValue>" In The Accordion "Wording"
    Then User Sees Success Alert "Wording applied to this entry. Save the entry to keep these changes."
    # 2nd Civil Fee Entry Validations
    Then User Selects "Paid" From The Dropdown "Fee status" In The Accordion "Civil fee"
    Then User Enters "<SearchDate>" Into The Date Field "Status date" In The Accordion "Civil fee"
    Then User Enters "PAY-12345" Into The Textbox "Payment reference" In The Accordion "Civil fee"
    When User Clicks On The "Add fee details" Button In The Accordion "Civil fee"
    Then User Clicks "Change" Link In Row Of Table "Current fee statuses table" In The Accordion "Civil fee"
      | Fee Status | Status Date  | Payment Ref |
      | PAID       | todaydisplay | PAY-12345   |
    Then User Sees Page Heading "Change payment reference"
    Then User Should See Summary List Row With Key "Status" And Value "PAID"
    Then User Should See Summary List Row With Key "Status date" And Value "<DisplayDate>"
    Then User Verifies The "Payment reference" Textbox Has Value "PAY-12345"
    When User Clicks On The "Cancel" Button
    # Verify Wording Success Banner and Wording Value retained after saving payment reference
    Then User Verifies Textbox With Placeholder "<placeholder>" Contains "<WordingValue>" In The Accordion "Wording"
    Then User Sees Success Alert "Wording applied to this entry. Save the entry to keep these changes."
    # Notes Validation
    Then User Enters "case123451234512345" Into The Textbox "Case reference" In The Accordion "Notes"
    Then User Enters "account12345123451234512345" Into The Textbox "Account reference" In The Accordion "Notes"
    Then User Enters "This is a test application with special requirements" Into The Textbox "Application details" In The Accordion "Notes"
    When User Clicks On The "Create entry" Button
    Then User Sees Validation Error Banner "There is a problem Case reference must be 15 characters or fewer Account reference must be 20 characters or fewer"
    Then User Enters "<CaseReference>" Into The Textbox "Case reference" In The Accordion "Notes"
    Then User Enters "<AccountReference>" Into The Textbox "Account reference" In The Accordion "Notes"
    Then User Enters "   " Into The Textbox "First name" In The Accordion "Applicant"
    When User Clicks On The "Create entry" Button
    Then User Sees Validation Error Banner "There is a problem Enter applicant first name"
    Then User Enters "Valid first name" Into The Textbox "First name" In The Accordion "Applicant"
    When User Clicks On The "Create entry" Button
    Then User Sees Success Banner "Application list entry created" Containing "The application list entry has been created successfully."
    Then User Sees Title of Page Contains "Applications list entry update"

    Examples:
      | User  | TableName | SearchDate | DisplayDate  | DOB       | Time  | Court                             | Description                             | Entries | Status | SelectButtonText | ButtonName | ApplicationTitle           | WordingText                                      | placeholder                  | WordingValue        | CaseReference | AccountReference | OffsiteFeeString                                                                                         | OffsiteFeeCode | OffsiteFeeValue | TotalFeeAmount | FeeReference | FeeAmount |
      | user1 | Lists     | today      | todaydisplay | today-30y | 10:20 | Leeds Combined Court Centre Set 7 | Applications to review at Test_{RANDOM} | 0       | OPEN   | Select           | Open       | Condemnation of Unfit Food | Application for the condemnation of food, namely | Enter a Describe Seized Food | Test Sample Wording | case12345     | account12345     | Selecting this will automatically apply the off site fee to the entry. This change is saved immediately. | CO1.1          | £30.00          | £284.00        | CO8.1        | £284.00   |

  @ARCPOC-222 @ARCPOC-1107 @ARCPOC-1282 @ARCPOC-1209 @ARCPOC-1241 @ARCPOC-1238 @ARCPOC-1302 @ARCPOC-1319 @ARCPOC-1971 @SC2
  Scenario Outline: Create an ALE With Regex Validations where Applicant = Oraganisation and Respondent = Organisation, using an Application Code with Fee Required = N and Respondent Required = Y
    Given User Authenticates Via API As "<User>"
    # Create Application List
    When User Makes POST API Request To "/application-lists" With Body:
      | date     | time   | status   | description   | durationHours | durationMinutes | courtLocationCode |
      | todayiso | <Time> | <Status> | <Description> |               |                 | LCCC065           |
    Then User Verify Response Status Code Should Be "201"
    Then User Stores Response Body Property "id" As "listId"
    When User Signs In With Microsoft SSO As "<User>"
    # Search Created Application List
    When User Searches Application List With:
      | Date         | Time | List description | CourtSearch | Court | Select list status | Other location description | Criminal justice area | CJASearch |
      | <SearchDate> |      |                  |             |       | <Status>           |                            |                       |           |
    When User Clicks "<SelectButtonText>" Then "<ButtonName>" Link From Menu In Row Of Table "<TableName>" With:
      | Date          | Time   | Location | Description   | Entries   | Status   |
      | <DisplayDate> | <Time> | <Court>  | <Description> | <Entries> | <Status> |
    ## Create Application under Application List
    Then User Clicks On The Link "Create application"
    Then User Sees Title of Page Contains "Create new entry"
    When User Clicks On The "Show all sections" Button
    Then User Should See The Button "Hide all sections"
    # Applicant Details Validations - Organisation
    When User Fills In The Applicant Details
      | Select applicant type | Organisation |
      | Organisation name     |              |
      | Address line 1        |              |
      | Address line 2        |              |
      | Town or city          |              |
      | County or region      |              |
      | Post town             |              |
      | Postcode              |              |
      | Phone number          |              |
      | Mobile number         |              |
      | Email address         |              |
    When User Clicks On The "Create entry" Button
    Then User Sees Validation Error Banner "Enter an application code Enter applicant organisation name Enter applicant address line 1"
    When User Fills In The Applicant Details
      | Select applicant type | Organisation                                                                                          |
      | Organisation name     | MvVh@&Jwx1tF08W%*9PtbD3a@j&zXbkdCVN!+6hU@KtSw=NrvHFn3UVcCAfPczq#q=+RQ7zQwo%cVC@*dxdf08!xOJn2*=AtV*zda |
      | Address line 1        | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v3                                                                  |
      | Address line 2        | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v3                                                                  |
      | Town or city          | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v3                                                                  |
      | County or region      | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v3                                                                  |
      | Post town             | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v3                                                                  |
      | Postcode              | CIKMOV 1AA                                                                                            |
      | Phone number          | 12345678901234567890                                                                                  |
      | Mobile number         | 12345678901234567890                                                                                  |
      | Email address         | invalid-email-address-format@.com                                                                     |
    When User Clicks On The "Create entry" Button
    Then User Sees Validation Error Banner "There is a problem Enter an application code Organisation name must be 100 characters or fewer Address line 1 must be 35 characters or fewer Address line 2 must be 35 characters or fewer Town or city must be 35 characters or fewer County or region must be 35 characters or fewer Post town must be 35 characters or fewer Enter a valid UK postcode Enter a valid UK telephone number Enter a valid UK mobile number Enter an email address in the correct format"
    When User Fills In The Applicant Details
      | Select applicant type | Organisation                                                                                         |
      | Organisation name     | MvVh@&Jwx1tF08W%*9PtbD3a@j&zXbkdCVN!+6hU@KtSw=NrvHFn3UVcCAfPczq#q=+RQ7zQwo%cVC@*dxdf08!xOJn2*=AtV*zd |
      | Address line 1        | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | Address line 2        | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | Town or city          | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | County or region      | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | Post town             | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | Postcode              | SW1A 2AA                                                                                             |
      | Phone number          | 020 7946 0000                                                                                        |
      | Mobile number         | 07123 456789                                                                                         |
      | Email address         | kDc5U@example.com                                                                                    |
    When User Clicks On The "Create entry" Button
    # Application Codes
    Then User Enters "CT99002" Into The Textbox "Application code" In The Accordion "Application codes"
    When User Clicks On The "Search" Button In The Accordion "Application codes"
    Then User Verifies Table "Codes" Has Sortable Headers "Code, Title, Bulk, Fee required" In The Accordion "Application codes"
    Then User Clicks "Add code" Button In Row Of Table "Codes" In The Accordion "Application codes"
      | Code    | Title              | Bulk | Fee required |
      | CT99002 | <ApplicationTitle> | No   | No           |
    Then User Verifies The "Application Title" Textbox Has Value "<ApplicationTitle>"
    Then User Verifies The Date field "Lodgement date" Has Value "<SearchDate>"
    # Wording Details
    Then User Verifies The "Wording" Accordion Has Value "<WordingText>"
    Then User Verifies The "Wording" Accordion Has textbox with placeholder "<placeholder>" and Enters "TestRef-001"
    # (Bug raised ARCPOC-1230/ARCPOC-1205/AARCPOC-1253 for below statement)
    When User Clicks On The "Apply wording" Button In The Accordion "Wording"
    Then User Sees Success Alert "Wording applied to this entry. Save the entry to keep these changes."
    # Then User Should See The Link "Dismiss"
    # Respondent Details Validations - Organisation
    When User Fills In The Respondent Details
      | Select type       | Organisation |
      | Organisation name |              |
      | Address line 1    |              |
      | Address line 2    |              |
      | Town or city      |              |
      | County or region  |              |
      | Post town         |              |
      | Postcode          |              |
      | Phone number      |              |
      | Mobile number     |              |
      | Email address     |              |
    When User Clicks On The "Create entry" Button
    Then User Sees Validation Error Banner "Enter respondent organisation name Enter respondent address line 1"
    When User Fills In The Respondent Details
      | Select type       | Organisation                                                                                          |
      | Organisation name | MvVh@&Jwx1tF08W%*9PtbD3a@j&zXbkdCVN!+6hU@KtSw=NrvHFn3UVcCAfPczq#q=+RQ7zQwo%cVC@*dxdf08!xOJn2*=AtV*zda |
      | Address line 1    | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v3                                                                  |
      | Address line 2    | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v3                                                                  |
      | Town or city      | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v3                                                                  |
      | County or region  | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v3                                                                  |
      | Post town         | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v3                                                                  |
      | Postcode          | CIKMOV 1AA                                                                                            |
      | Phone number      | 12345678901234567890                                                                                  |
      | Mobile number     | 12345678901234567890                                                                                  |
      | Email address     | invalid-email-address-format@.com                                                                     |
    When User Clicks On The "Create entry" Button
    Then User Sees Validation Error Banner "There is a problem Organisation name must be 100 characters or fewer Address line 1 must be 35 characters or fewer Address line 2 must be 35 characters or fewer Town or city must be 35 characters or fewer County or region must be 35 characters or fewer Post town must be 35 characters or fewer Enter a valid UK postcode Enter a valid UK telephone number Enter a valid UK mobile number Enter an email address in the correct format"
    When User Fills In The Respondent Details
      | Select type       | Organisation                                                                                         |
      | Organisation name | MvVh@&Jwx1tF08W%*9PtbD3a@j&zXbkdCVN!+6hU@KtSw=NrvHFn3UVcCAfPczq#q=+RQ7zQwo%cVC@*dxdf08!xOJn2*=AtV*zd |
      | Address line 1    | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | Address line 2    | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | Town or city      | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | County or region  | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | Post town         | !B9ktg=74tussmheR%pNc!Veqjtd57!y58v                                                                  |
      | Postcode          | SW1A 2AA                                                                                             |
      | Phone number      | 020 7946 0000                                                                                        |
      | Mobile number     | 07123 456789                                                                                         |
      | Email address     | valid.email@address.com                                                                              |
    # Civil Fee Details - No fee required validations
    Then User Should See The Text "No fee required" In The Accordion "Civil fee"
    Then User Verifies Dropdown "Fee status" Is Disabled In The Accordion "Civil fee"
    Then User Verifies Date Field "Status date" Is Disabled In The Accordion "Civil fee"
    Then User Verifies The Textbox "Payment reference" Is Disabled In The Accordion "Civil fee"
    Then User Verifies The Button "Add fee details" Is Disabled In The Accordion "Civil fee"
    # Notes Details
    Then User Enters "<CaseReference>" Into The Textbox "Case reference" In The Accordion "Notes"
    Then User Enters "<AccountReference>" Into The Textbox "Account reference" In The Accordion "Notes"
    When User Clicks On The "Create entry" Button
    Then User Sees Success Banner "Application list entry created" Containing "The application list entry has been created successfully."
    Then User Sees Title of Page Contains "Applications list entry update"
    Examples:
      | User  | SearchDate | DisplayDate  | Time  | Court                             | Description                                  | Entries | Status | SelectButtonText | ButtonName | ApplicationTitle                               | WordingText                                                                                                                                                        | placeholder       | TableName | CaseReference | AccountReference |
      | user1 | today      | todaydisplay | 10:20 | Leeds Combined Court Centre Set 7 | Applications to review at Test_{SCENARIO_ID} | 0       | OPEN   | Select           | Open       | Issue of liability order summons - council tax | Attends to swear a complaint for the issue of a summons for the debtor to answer an application for a liability order in relation to unpaid council tax (reference | Enter a Reference | Lists     | case{RANDOM}  | account{RANDOM}  |

  @regression @ARCPOC-1107 @ARCPOC-1282 @ARCPOC-1209 @ARCPOC-1241 @ARCPOC-1238 @ARCPOC-1302 @ARCPOC-1319 @ARCPOC-1561 @ARCPOC-1823 @ARCPOC-1838 @ARCPOC-19069 @ARCPOC-1971 @SC3
  Scenario Outline: Create an ALE With Regex Validations where Applicant = Standard Applicant, Respondent = Bulk Application using an Application Code with Fee Required = Y and Respondent Required = N
    Given User Authenticates Via API As "<User>"
    # Create Application List
    When User Makes POST API Request To "/application-lists" With Body:
      | date     | time   | status   | description   | durationHours | durationMinutes | courtLocationCode |
      | todayiso | <Time> | <Status> | <Description> |               |                 | LCCC065           |
    Then User Verify Response Status Code Should Be "201"
    Then User Stores Response Body Property "id" As "listId"
    When User Signs In With Microsoft SSO As "<User>"
    # Search Created Application List
    When User Searches Application List With:
      | Date         | Time | List description | CourtSearch | Court | Select list status | Other location description | Criminal justice area | CJASearch |
      | <SearchDate> |      |                  |             |       | <Status>           |                            |                       |           |
    When User Clicks "<SelectButtonText>" Then "<ButtonName>" Link From Menu In Row Of Table "<TableName>" With:
      | Date          | Time   | Location | Description   | Entries   | Status   |
      | <DisplayDate> | <Time> | <Court>  | <Description> | <Entries> | <Status> |
    ## Create Application under Application List
    Then User Clicks On The Link "Create application"
    Then User Sees Title of Page Contains "Create new entry"
    When User Clicks On The "Show all sections" Button
    Then User Should See The Button "Hide all sections"
    # Applicant Details - Standard Applicant
    Then User Selects "Standard Applicant" In The "Select applicant type" Dropdown
    Then User Enters "APP025_12345" Into The Textbox "Code" In The Accordion "Applicant"
    Then User Enters "kL9#mP2vN7xZ4qR1tY8uW3iO6aE0sD5fG9hJ2kL4nB6vC8xX0zQ1wE3rT5yU7iI9oO2pP4aA6sS8dD0fF2gG4hH6jJ8kK0lL2qwer" Into The Textbox "Standard applicant name" In The Accordion "Applicant"
    When User Clicks On The "Search" Button
    Then User Sees Validation Error Banner "There is a problem Code must be 10 characters or fewer Standard applicant name must be 100 characters or fewer"
    Then User Enters "12APP25" Into The Textbox "Code" In The Accordion "Applicant"
    Then User Enters "Miss Ava Johnson" Into The Textbox "Standard applicant name" In The Accordion "Applicant"
    When User Clicks On The "Search" Button
    Then User Should See The Text "No results found." In The Accordion "Applicant"
    Then User Enters "<StdAppCode>" Into The Textbox "Code" In The Accordion "Applicant"
    Then User Enters "British" Into The Textbox "Standard applicant name" In The Accordion "Applicant"
    When User Clicks On The "Search" Button
    Then User Should See The Text "<StdAppName>" In The Accordion "Applicant"
    Then User Should See The Exact Text "<StdAppCode>" In The Accordion "Applicant"
    Then User Checks The Checkbox With Label "Select <StdAppCode>" In The Accordion "Applicant"
    Then User Should See The Text "Currently selected <StdAppCode> <StdAppName>" In The Accordion "Applicant"
    # Application Codes
    Then User Enters "<AppCodeLodgementDate>" Into The Date Field "Lodgement date" In The Accordion "Application codes"
    Then User Enters "MH99001" Into The Textbox "Application code" In The Accordion "Application codes"
    When User Clicks On The "Search" Button In The Accordion "Application codes"
    Then User Verifies Table "Codes" Has Sortable Headers "Code, Title, Bulk, Fee required" In The Accordion "Application codes"
    Then User Clicks "Add code" Button In Row Of Table "Codes" In The Accordion "Application codes"
      | Code    | Title              | Bulk | Fee required |
      | MH99001 | <ApplicationTitle> | Yes  | Yes          |
    Then User Verifies The "Application Title" Textbox Has Value "<ApplicationTitle>"
    Then User Verifies The Date field "Lodgement date" Has Value "<AppCodeLodgementDate>"
    # Wording Details
    Then User Verifies The "Wording" Accordion Has Value "<WordingText>"
    Then User Verifies The "Wording" Accordion Has textbox with placeholder "<placeholder>" and Enters "<InvalidWordingValue>"
    # (Bug raised ARCPOC-1230/ARCPOC-1205/AARCPOC-1253 for below statement)
    When User Clicks On The "Apply wording" Button In The Accordion "Wording"
    Then User Sees Validation Error Banner "There is a problem Number in the wording section must be 4 characters or fewer"
    Then User Verifies The "Wording" Accordion Has textbox with placeholder "<placeholder>" and Enters "<ValidWordingValue>"
    When User Clicks On The "Apply wording" Button In The Accordion "Wording"
    Then User Sees Success Alert "Wording applied to this entry. Save the entry to keep these changes."
    # Respondent Details provided (as Bulk Application) even though Respondent Required = N as it is optional provide Respondent Details
    When User Fills In The Respondent Details
      | Select type           | Bulk Application |
      | Number of respondents | abc              |
    When User Clicks On The "Create entry" Button
    Then User Sees Validation Error Banner "There is a problem Number of respondents must be a whole number from 1 to 9999 Select a fee status Enter a valid status date"
    When User Fills In The Respondent Details
      | Select type           | Bulk Application |
      | Number of respondents | 0                |
    When User Clicks On The "Create entry" Button
    Then User Sees Validation Error Banner "There is a problem Number of respondents must be a whole number from 1 to 9999 Select a fee status Enter a valid status date"
    When User Fills In The Respondent Details
      | Select type           | Bulk Application |
      | Number of respondents | 12345            |
    When User Clicks On The "Create entry" Button
    Then User Sees Validation Error Banner "There is a problem Number of respondents must be a whole number from 1 to 9999 Select a fee status Enter a valid status date"
    When User Fills In The Respondent Details
      | Select type           | Bulk Application |
      | Number of respondents | 1234             |
    When User Clicks On The "Create entry" Button
    # Civil Fee Details
    When User Verifies The Checkbox With Label "Off site fee applies" In The Accordion "Civil fee" Is Enabled
    Then User Should See The Text "<OffsiteFeeString>" In The Accordion "Civil fee"
    Then User Should See Summary List Row With Key "Fee reference" And Value "<FeeReference>"
    Then User Should See Summary List Row With Key "Amount" And Value "<FeeAmount>"
    Then User Verifies The Checkbox With Label " Off site fee applies " In The Accordion "Civil fee" Is Unchecked
    Then User Checks The Checkbox With Label " Off site fee applies " In The Accordion "Civil fee"
    # Bug ARCPOC-1241 is raised
    Then User Should See Summary List Row With Key "Off site fee reference" And Value "<OffsiteFeeCode>"
    Then User Should See Summary List Row With Key "Off site fee amount" And Value "<OffsiteFeeValue>"
    Then User Should See Summary List Row With Key "Total fee amount" And Value "<TotalFeeAmount>"
    Then User Selects "Paid" From The Dropdown "Fee status" In The Accordion "Civil fee"
    Then User Enters "<SearchDate>" Into The Date Field "Status date" In The Accordion "Civil fee"
    Then User Enters "<PaymentReference>" Into The Textbox "Payment reference" In The Accordion "Civil fee"
    When User Clicks On The "Add fee details" Button In The Accordion "Civil fee"
    # Notes Details
    Then User Enters "<CaseReference>" Into The Textbox "Case reference" In The Accordion "Notes"
    Then User Enters "<AccountReference>" Into The Textbox "Account reference" In The Accordion "Notes"
    Then User Enters "This is a test application with special requirements" Into The Textbox "Application details" In The Accordion "Notes"
    # Submit Application
    When User Clicks On The "Create entry" Button
    Then User Sees Success Banner "Application list entry created" Containing "The application list entry has been created successfully."
    Then User Sees Title of Page Contains "Applications list entry update"

    Examples:
      | User  | TableName | SearchDate | AppCodeLodgementDate | DisplayDate  | Time  | Court                             | Description                             | Entries | Status | SelectButtonText | ButtonName | ApplicationTitle                                                          | WordingText                                                                                                                                        | placeholder    | InvalidWordingValue | ValidWordingValue | PaymentReference | CaseReference | AccountReference | OffsiteFeeString                                         | OffsiteFeeCode | OffsiteFeeValue | TotalFeeAmount | FeeReference | FeeAmount | StdAppCode | StdAppName                  |
      | user1 | Lists     | today      | 01/01/2025           | todaydisplay | 10:20 | Leeds Combined Court Centre Set 7 | Applications to review at Test_{RANDOM} | 0       | OPEN   | Select           | Open       | Issue of warrant of arrest in commitment proceedings - council tax (bulk) | Attends to swear a complaint for the issue of warrants of arrest for the debtors to answer an application for committal to prison (number of cases | Enter a Number | today               | test              | PAY-12345        | case12345     | account12345     | Selecting this will apply the off site fee to the entry. | CO1.1          | £28.00          | £292.00        | CO10.1       | £264.00   | BGAS       | British Gas Trading Limited |
